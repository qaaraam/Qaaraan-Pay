import "server-only";
import { verifyPassword } from "better-auth/crypto";
import { audit } from "@/lib/audit";
import { billingOn, stripe } from "@/lib/billing";
import { groupCipher, unwrapGroupKey } from "@/lib/crypto";
import type { Viewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { sendNotice } from "@/lib/email";
import { GroupError } from "@/lib/errors";
import { memberReference } from "@/lib/money";

/**
 * UK data rights: a person can download what the app holds about them, and close their account.
 * Closing keeps the group's records complete: their past payments stay in the statement under
 * "Former member", but their name, email, login, messages and proof files are removed.
 */

const cipherOf = (group: { id: string; wrappedKey: string }) => groupCipher(group.id, unwrapGroupKey(group.id, group.wrappedKey));
const pounds = (pence: string) => (Number(pence) / 100).toFixed(2);
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

// ---------- download my data ----------

export async function exportMyData(viewer: Viewer) {
  const user = await db.user.findUniqueOrThrow({ where: { id: viewer.id } });
  const memberships = await db.membership.findMany({ where: { userId: viewer.id }, include: { group: true }, orderBy: { joinedAt: "asc" } });

  const groups = [];
  for (const m of memberships) {
    const c = cipherOf(m.group);
    const [proofs, payments, messages] = await Promise.all([
      db.proof.findMany({ where: { membershipId: m.id }, orderBy: { createdAt: "asc" } }),
      db.entry.findMany({ where: { membershipId: m.id }, orderBy: { bookedOn: "asc" } }),
      db.message.findMany({ where: { membershipId: m.id, deletedAt: null }, orderBy: { createdAt: "asc" } }),
    ]);
    groups.push({
      group: c.dec("name", m.group.nameEnc),
      yourRole: m.role === "ODAYGA" ? "odayga" : "member",
      status: m.status.toLowerCase(),
      nameShownToTheGroup: c.dec("display-name", m.displayNameEnc),
      yourPaymentReference: memberReference(m.id),
      agreedToShareNameAndPaymentsOn: m.consentAt.toISOString(),
      joined: m.joinedAt.toISOString(),
      ended: m.endedAt?.toISOString() ?? null,
      reasonForRemoval: m.removedReasonEnc ? c.dec("removed-reason", m.removedReasonEnc) : null,
      stoppedByQaaraanPay: m.suspendedAt || m.staffRemovedAt ? { since: (m.staffRemovedAt ?? m.suspendedAt)!.toISOString(), reason: m.staffReason } : null,
      monthlyPayment: { status: m.subscriptionStatus, paidUntil: day(m.paidUntil) },
      proofsYouSent: proofs.map((p) => ({
        sent: p.createdAt.toISOString(),
        paidOn: day(p.paidOn),
        amountPounds: pounds(c.dec("amount", p.amountEnc)),
        note: c.dec("note", p.noteEnc),
        fileName: c.dec("file-name", p.fileNameEnc),
        status: p.status.toLowerCase(),
        reasonNotAccepted: p.rejectReasonEnc ? c.dec("reject-reason", p.rejectReasonEnc) : null,
      })),
      paymentsInTheStatement: payments.map((e) => ({
        date: day(e.bookedOn),
        direction: e.direction === "IN" ? "in" : "out",
        amountPounds: pounds(c.dec("amount", e.amountEnc)),
        description: c.dec("description", e.descriptionEnc),
      })),
      yourChatMessages: messages.map((msg) => ({ sent: msg.createdAt.toISOString(), private: msg.toMembershipId !== null, text: c.dec("message", msg.bodyEnc) })),
    });
  }

  const [sessions, log, feedback] = await Promise.all([
    db.session.findMany({ where: { userId: viewer.id }, select: { createdAt: true, expiresAt: true, ipAddress: true, userAgent: true } }),
    db.auditLog.findMany({ where: { actorId: viewer.id }, orderBy: { at: "asc" }, select: { at: true, action: true, ipAddress: true } }),
    db.feedback.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "asc" } }),
  ]);
  await audit({ action: "account.data_downloaded", actorId: viewer.id });

  return {
    about:
      "Everything Qaaraan Pay holds about you. Proof photos are not included: open them in the app. Other members' details are left out.",
    madeAt: new Date().toISOString(),
    account: {
      name: user.name,
      email: user.email,
      emailConfirmed: user.emailVerified,
      created: user.createdAt.toISOString(),
      twoStepLogin: !!user.twoFactorEnabled,
      dailyChatEmails: user.chatEmails,
      hasPaymentAccountWithStripe: !!user.stripeCustomerId,
    },
    groups,
    feedbackYouSent: feedback.map((f) => ({ sent: f.createdAt.toISOString(), kind: f.kind.toLowerCase(), text: f.text, page: f.page })),
    signedInOn: sessions.map((s) => ({ started: s.createdAt.toISOString(), ends: s.expiresAt.toISOString(), ipAddress: s.ipAddress, device: s.userAgent })),
    yourActions: log.map((l) => ({ at: l.at.toISOString(), action: l.action, ipAddress: l.ipAddress })),
  };
}

// ---------- close my account ----------

export const CLOSE_WORD = "CLOSE";

/** What stops this person closing their account right now, or null if nothing does. */
export async function closeBlocker(viewer: Viewer) {
  if (viewer.role !== "USER") return "Staff accounts are closed by the super admin. Ask them to change your role first.";
  const run = await db.group.findUnique({ where: { odaygaId: viewer.id }, select: { id: true, suspendedAt: true, removedAt: true } });
  if (run) {
    const others = await db.membership.count({ where: { groupId: run.id, status: "ACTIVE", userId: { not: viewer.id } } });
    if (others && (run.suspendedAt || run.removedAt)) return "Qaaraan Pay has stopped the group you run. Contact support to close your account.";
    if (others) return "You run a group. Hand it over to another member first, from your group's page.";
  }
  return null;
}

export async function closeAccount(viewer: Viewer, input: { password: string; typed: string }) {
  const blocker = await closeBlocker(viewer);
  if (blocker) throw new GroupError(blocker);
  if (input.typed.trim().toUpperCase() !== CLOSE_WORD) throw new GroupError(`Type ${CLOSE_WORD} to confirm.`);
  const account = await db.account.findFirst({ where: { userId: viewer.id, providerId: "credential" }, select: { password: true } });
  if (!account?.password || !(await verifyPassword({ hash: account.password, password: input.password }))) {
    throw new GroupError("That password is not right.");
  }
  await eraseAccount(viewer, {
    reason: "Closed by the person",
    email: "Your account is closed and your personal details are removed. Your past payments stay in your group's statement as \"Former member\", so the group's totals stay right.\n\nIf you did not do this, reply to this email.\n\nQaaraan Pay",
  });
  await audit({ action: "account.closed", actorId: viewer.id });
}

/**
 * Removes a person's account for good. The caller has already checked that this is allowed, and
 * that any group they run has nobody else in it: such a group is deleted with them.
 */
export async function eraseAccount(person: { id: string; email: string }, words: { reason: string; email: string }) {
  // 1. Stop the £1 a month at Stripe, so nobody is charged after closing.
  const memberships = await db.membership.findMany({ where: { userId: person.id }, include: { group: true } });
  if (billingOn()) {
    for (const m of memberships) {
      if (!m.subscriptionId || ["canceled", "incomplete_expired"].includes(m.subscriptionStatus ?? "")) continue;
      await stripe().subscriptions.cancel(m.subscriptionId);
    }
  }

  // 2. The goodbye email goes before the address is removed.
  await sendNotice({
    to: person.email,
    subject: "Your Qaaraan Pay account is closed",
    text: words.email,
  });

  const now = new Date();
  await db.$transaction(async (tx) => {
    for (const m of memberships) {
      // A group the person ran alone is closed with them: nobody else can see it.
      if (m.group.odaygaId === person.id) {
        await tx.group.delete({ where: { id: m.groupId } });
        continue;
      }
      const c = cipherOf(m.group);
      await tx.membership.update({
        where: { id: m.id },
        data: {
          status: m.status === "ACTIVE" ? "LEFT" : m.status,
          endedAt: m.endedAt ?? now,
          displayNameEnc: c.enc("display-name", "Former member"),
          removedReasonEnc: null,
          // Nobody can bring a closed account back into a group.
          staffRemovedAt: null,
          staffReason: null,
          chatReadAt: null,
        },
      });
      // Messages: the text is wiped; the chat shows "Deleted by the sender".
      const messages = await tx.message.findMany({ where: { membershipId: m.id, deletedAt: null }, select: { id: true } });
      for (const msg of messages) {
        await tx.message.update({ where: { id: msg.id }, data: { bodyEnc: c.enc("message", ""), deletedAt: now, deletedById: m.id } });
      }
      // Proofs: waiting ones go; decided ones keep date, amount and decision for the group's records,
      // but the photo, file name and note are wiped.
      await tx.proof.deleteMany({ where: { membershipId: m.id, status: "PENDING" } });
      const decided = await tx.proof.findMany({ where: { membershipId: m.id }, select: { id: true } });
      for (const p of decided) {
        await tx.proof.update({
          where: { id: p.id },
          data: { fileEnc: new Uint8Array(c.encBytes("proof-file", Buffer.alloc(0))), fileNameEnc: c.enc("file-name", ""), noteEnc: c.enc("note", "") },
        });
      }
    }
    await tx.session.deleteMany({ where: { userId: person.id } });
    await tx.account.deleteMany({ where: { userId: person.id } });
    await tx.twoFactor.deleteMany({ where: { userId: person.id } });
    await tx.emailSent.deleteMany({ where: { userId: person.id } });
    await tx.pushSubscription.deleteMany({ where: { userId: person.id } });
    await tx.feedback.deleteMany({ where: { userId: person.id } });
    await tx.user.update({
      where: { id: person.id },
      data: {
        name: "Closed account",
        email: `closed-${person.id}@closed.invalid`,
        emailVerified: false,
        image: null,
        twoFactorEnabled: false,
        chatEmails: false,
        lockedAt: now,
        lockedReason: words.reason,
      },
    });
  });
}
