import "server-only";
import { billingOn, memberAccess, MONTHLY_PENCE } from "@/lib/billing";
import { db } from "@/lib/db";
import { emailServiceOn, sendEmail, sendNotice } from "@/lib/email";

/**
 * The emails the app sends about groups. They never include group data (group name, amounts,
 * reasons or messages), only that something happened and a link to sign in and see it.
 */

const base = () => (process.env.BETTER_AUTH_URL ?? "http://localhost:3400").replace(/\/$/, "");
const groupLink = (groupId: string) => `${base()}/groups/${groupId}`;
const pounds = `£${(MONTHLY_PENCE / 100).toFixed(2)}`;
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });
const SIGN_OFF = "\n\nQaaraan Pay";

async function emailOf(userId: string) {
  return (await db.user.findUnique({ where: { id: userId }, select: { email: true } }))?.email ?? null;
}

/** Sends an email at most once per person, kind and key. Returns true when it was sent now. */
export async function once(userId: string, kind: string, key: string, message: { subject: string; text: string }) {
  const to = await emailOf(userId);
  if (!to) return false;
  const claimed = await db.emailSent.createMany({ data: [{ userId, kind, key }], skipDuplicates: true });
  if (!claimed.count) return false;
  try {
    await sendEmail({ to, ...message });
    return true;
  } catch (error) {
    // Not sent: free the record so tomorrow's run tries again.
    await db.emailSent.deleteMany({ where: { userId, kind, key } });
    console.error(`[email] ${kind} not sent: ${(error as Error).message}`);
    return false;
  }
}

// ---------- right after something happens ----------

export async function noticeProofSent(groupId: string) {
  const group = await db.group.findUnique({ where: { id: groupId }, select: { odaygaId: true } });
  const to = group && (await emailOf(group.odaygaId));
  if (!to) return;
  await sendNotice({
    to,
    subject: "A proof of payment is waiting for you",
    text: `A member of your group sent a proof of payment. Please check it and accept or reject it:\n${groupLink(groupId)}${SIGN_OFF}`,
  });
}

export async function noticeProofDecided(groupId: string, membershipId: string, accepted: boolean) {
  const membership = await db.membership.findUnique({ where: { id: membershipId }, select: { userId: true } });
  const to = membership && (await emailOf(membership.userId));
  if (!to) return;
  await sendNotice({
    to,
    subject: accepted ? "Your proof of payment was accepted" : "Your proof of payment was not accepted",
    text: accepted
      ? `The odayga accepted your proof of payment. It is now in your group's statement:\n${groupLink(groupId)}${SIGN_OFF}`
      : `The odayga did not accept your proof of payment. Their reason is in the app:\n${groupLink(groupId)}${SIGN_OFF}`,
  });
}

export async function noticePaymentFailed(membershipId: string) {
  const membership = await db.membership.findUnique({ where: { id: membershipId }, select: { userId: true, groupId: true } });
  const to = membership && (await emailOf(membership.userId));
  if (!to) return;
  await sendNotice({
    to,
    subject: `Your ${pounds} payment did not go through`,
    text: `Stripe could not take your ${pounds} for Qaaraan Pay. Please check your card. You can change it here:\n${groupLink(membership.groupId)}\n\nYou keep access for 7 days while you sort it out.${SIGN_OFF}`,
  });
}

/**
 * The invite link, to the person the odayga named. Like every email it says nothing about the group, not even
 * who runs it. Returns whether it was really sent, so the odayga is told to share the link themselves if not.
 */
export async function emailInvite(to: string, token: string) {
  if (!emailServiceOn() && process.env.NODE_ENV === "production") return false;
  try {
    await sendEmail({
      to,
      subject: "You are invited to a savings group",
      text: `Someone who runs a savings group on Qaaraan Pay invited you to join it.\n\nThis invite is only for you. Use this email address when you create your account or sign in:\n${base()}/join/${token}\n\nIf you do not know what this is, ignore this email. Nothing happens unless you join.${SIGN_OFF}`,
    });
    return true;
  } catch (error) {
    console.error(`[email] Invite not sent: ${(error as Error).message}`);
    return false;
  }
}

/** Our staff stopped a group (told to its odayga) or one member (told to them), or switched it back on. */
export async function noticeStaffAction(userId: string, groupId: string, about: "group" | "member", what: "suspend" | "remove" | "restore") {
  const to = await emailOf(userId);
  if (!to) return;
  const thing = about === "group" ? "your savings group" : "your place in a savings group";
  const did = { suspend: "suspended", remove: "removed", restore: "switched back on" }[what];
  await sendNotice({
    to,
    subject: `Qaaraan Pay has ${did} ${thing}`,
    text:
      what === "restore"
        ? `We have switched ${thing} back on. You can open it again:\n${groupLink(groupId)}${SIGN_OFF}`
        : `We have ${did} ${thing}. The records are kept. Sign in to see the reason. If you think this is wrong, contact our support:\n${groupLink(groupId)}${SIGN_OFF}`,
  });
}

/** The odayga cannot be reached, so our staff are giving the group to a member. Told to both. */
export async function noticeNewHead(headId: string, newHeadId: string, groupId: string, step: { from: Date } | "done") {
  const [head, newHead] = await Promise.all([emailOf(headId), emailOf(newHeadId)]);
  const link = `${groupLink(groupId)}${SIGN_OFF}`;
  const done = step === "done";
  if (head) {
    await sendNotice({
      to: head,
      subject: done ? "Your savings group has a new odayga" : "Are you still running your savings group?",
      text: done
        ? `We could not reach you, so a member now runs your group. You are still a member. If this is wrong, contact our support:\n${link}`
        : `We were told that you can no longer run your group. If we hear nothing, a member can take over from ${day(step.from)}.\n\nIf you are still here, open your group and press "I am still the odayga". Nothing will change:\n${link}`,
    });
  }
  if (newHead) {
    await sendNotice({
      to: newHead,
      subject: done ? "You now run your savings group" : "You were chosen to run your savings group",
      text: done
        ? `You are now the odayga of your group. Switch on two-step login when the app asks, then you can manage it:\n${link}`
        : `Our support chose you to run your group, because its odayga cannot be reached. It can happen from ${day(step.from)}, unless the odayga answers. If you do not want this, contact our support:\n${link}`,
    });
  }
}

// ---------- once a day ----------

/** Reminders and chat summaries. Safe to run more than once a day: each email goes once. */
export async function runDailyEmails(now = new Date()) {
  const counts = { freeEnding: 0, due: 0, paused: 0, chat: 0 };
  if (!emailServiceOn() && process.env.NODE_ENV === "production") return { ...counts, skipped: "no email service" };

  const members = await db.membership.findMany({
    // Nobody is reminded about a group that our staff stopped: they cannot open it.
    where: { status: "ACTIVE", suspendedAt: null, group: { suspendedAt: null, removedAt: null } },
    include: { group: { select: { freeUntil: true, feePaidAt: true } } },
  });

  if (billingOn()) {
    for (const m of members) {
      if (m.role !== "MEMBER") continue;
      const access = memberAccess({ ...m, freeUntil: m.group.freeUntil, billing: true, now });
      const link = groupLink(m.groupId);
      if (access.state === "free" && access.until.getTime() - now.getTime() <= 3 * 86_400_000 && !m.subscriptionId) {
        const sent = await once(m.userId, "free-ending", `${m.groupId}:${access.until.toISOString().slice(0, 10)}`, {
          subject: "Your free time in your savings group ends soon",
          text: `Your free time ends on ${day(access.until)}. After that it is ${pounds} a month. Set it up now and nothing is taken before then:\n${link}${SIGN_OFF}`,
        });
        if (sent) counts.freeEnding++;
      } else if (access.state === "due") {
        const sent = await once(m.userId, "due", `${m.groupId}:${access.payBy.toISOString().slice(0, 10)}`, {
          subject: "Please pay to keep seeing your savings group",
          text: `Your free time has ended. Pay ${pounds} a month by ${day(access.payBy)} to keep seeing your group. Your payments in the group are kept either way:\n${link}${SIGN_OFF}`,
        });
        if (sent) counts.due++;
      } else if (access.state === "paused") {
        const sent = await once(m.userId, "paused", `${m.groupId}:${access.since.toISOString().slice(0, 10)}`, {
          subject: "Your access to your savings group is paused",
          text: `Your access is paused because the ${pounds} a month was not paid. Your records are kept. Pay to see the group again:\n${link}${SIGN_OFF}`,
        });
        if (sent) counts.paused++;
      }
    }
  }

  // Chat: one email a day at most, only when there is something new and the person has not switched it off.
  const users = new Map((await db.user.findMany({ where: { id: { in: members.map((m) => m.userId) } }, select: { id: true, chatEmails: true } })).map((u) => [u.id, u]));
  const today = now.toISOString().slice(0, 10);
  for (const m of members) {
    if (!users.get(m.userId)?.chatEmails) continue;
    const access = memberAccess({ ...m, freeUntil: m.group.freeUntil, billing: billingOn(), now });
    if (access.state === "paused") continue;
    const fresh = await db.message.count({
      where: {
        groupId: m.groupId,
        deletedAt: null,
        membershipId: { not: m.id },
        // Group messages since the chat was last opened, and private messages to this person not opened yet.
        OR: [
          { toMembershipId: null, createdAt: { gt: m.chatReadAt ?? m.joinedAt } },
          { toMembershipId: m.id, readAt: null },
        ],
      },
    });
    if (!fresh) continue;
    const sent = await once(m.userId, "chat", `${m.groupId}:${today}`, {
      subject: fresh === 1 ? "1 new message in your group chat" : `${fresh} new messages in your group chat`,
      text: `There ${fresh === 1 ? "is 1 new message" : `are ${fresh} new messages`} in your group chat:\n${groupLink(m.groupId)}/chat\n\nTo stop these emails, switch off chat emails on your account page:\n${base()}/account${SIGN_OFF}`,
    });
    if (sent) counts.chat++;
  }
  return counts;
}
