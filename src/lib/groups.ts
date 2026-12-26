import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { groupCipher, hashToken, isTestWrapped, newGroupKey, newInviteToken, rewrapWithMaster, unwrapGroupKey } from "@/lib/crypto";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { Prisma } from "@/generated/prisma/client";
import { feeDue, memberAccess, billingOn, stopMonthly, type Access } from "@/lib/billing";
import { GroupError } from "@/lib/errors";

/**
 * Groups, members and invites. Every function takes the signed-in viewer and checks,
 * itself, that the viewer may do this to this group. Group data is opened only here,
 * only for an active member of that group.
 */

export { GroupError };

export const INVITE_DAYS = 14;
export const VIEW_LOG_MINUTES = 30;
export const LIMITS = { name: [3, 60], purpose: [0, 300], reason: [5, 300], inviteName: [2, 60] } as const;
export const MAX_GOAL_PENCE = 100_000_000; // £1,000,000

// ---------- money ----------

/** "1,250.50" or "£1250" → 125050 pence. Empty → null. Anything odd → error. */
export function parsePounds(text: string): number | null {
  const clean = text.replace(/[£,\s]/g, "");
  if (!clean) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) throw new GroupError("Write the goal as an amount in pounds, such as 2000 or 2,000.50.");
  const [whole, frac = ""] = clean.split(".");
  const pence = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (pence < 100 || pence > MAX_GOAL_PENCE) throw new GroupError("The goal must be between £1 and £1,000,000.");
  return pence;
}

export function formatPounds(pence: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

// ---------- reading ----------

type GroupRow = Prisma.GroupGetPayload<object>;

/**
 * A group made in test mode is moved to the master key (QP_MASTER_KEY) the first time it is opened
 * once that key is set, so it no longer depends on the login secret. The data itself is unchanged.
 */
async function upgradeTestKey(group: { id: string; wrappedKey: string }) {
  if (!isTestWrapped(group.wrappedKey)) return;
  const wrapped = rewrapWithMaster(group.id, unwrapGroupKey(group.id, group.wrappedKey));
  if (!wrapped) return;
  await db.group.updateMany({ where: { id: group.id, wrappedKey: group.wrappedKey }, data: { wrappedKey: wrapped } });
}

function openGroup(group: GroupRow) {
  const c = groupCipher(group.id, unwrapGroupKey(group.id, group.wrappedKey));
  const goal = c.dec("goal", group.goalEnc);
  return {
    cipher: c,
    details: {
      id: group.id,
      name: c.dec("name", group.nameEnc),
      purpose: c.dec("purpose", group.purposeEnc),
      goalPence: goal ? Number(goal) : null,
      createdAt: group.createdAt,
      freeUntil: group.freeUntil,
      feePaidAt: group.feePaidAt,
    },
  };
}

/** A short code for a group, so its odayga and our staff can talk about it without using its name. */
export const groupCode = (groupId: string) => "G" + groupId.replace(/-/g, "").slice(0, 6).toUpperCase();

/** Stopped by Qaaraan Pay staff (src/lib/staff-groups.ts): the whole group, or this member only. */
export function staffStop(m: { suspendedAt: Date | null; group: { suspendedAt: Date | null; removedAt: Date | null } }) {
  if (m.group.removedAt) return "groupRemoved" as const;
  if (m.group.suspendedAt) return "groupSuspended" as const;
  return m.suspendedAt ? ("memberSuspended" as const) : null;
}

/** For someone our staff stopped: what happened, and the reason if it is theirs to read (the odayga for a group, the member for themselves). */
export async function stoppedIn(viewer: Viewer, groupId: string) {
  if (!/^[0-9a-f-]{36}$/.test(groupId)) return null;
  const me = await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } }, include: { group: true } });
  if (!me) return null;
  const stop = me.status === "ACTIVE" ? staffStop(me) : me.status === "REMOVED" && me.staffRemovedAt ? ("memberRemoved" as const) : null;
  if (!stop) return null;
  const wholeGroup = stop === "groupRemoved" || stop === "groupSuspended";
  return {
    stop,
    name: openGroup(me.group).details.name,
    code: groupCode(groupId),
    // Suspended on their own: the £1 a month carries on, so they are told, and can still stop it.
    stillPaying: stop === "memberSuspended" && billingOn() && ["active", "trialing", "past_due"].includes(me.subscriptionStatus ?? ""),
    reason: wholeGroup ? (me.role === "ODAYGA" ? me.group.staffReason : null) : me.staffReason,
  };
}

/** A group where the viewer is paused for not paying: only its name, for the page asking them to pay. */
export async function pausedIn(viewer: Viewer, groupId: string) {
  if (!/^[0-9a-f-]{36}$/.test(groupId)) return null;
  const me = await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } }, include: { group: true } });
  if (!me || me.status !== "ACTIVE" || staffStop(me)) return null;
  const access = memberAccess({ ...me, freeUntil: me.group.freeUntil, billing: billingOn() });
  if (access.state !== "paused") return null;
  return { groupId, name: openGroup(me.group).details.name, since: access.since };
}

/** The viewer's groups, for the account page. */
export async function myGroups(viewer: Viewer) {
  const rows = await db.membership.findMany({
    where: { userId: viewer.id, status: "ACTIVE" },
    include: { group: true },
    orderBy: { joinedAt: "asc" },
  });
  await Promise.all(rows.map((m) => upgradeTestKey(m.group)));
  return rows.map((m) => ({ id: m.groupId, role: m.role, name: openGroup(m.group).details.name, stopped: staffStop(m) !== null }));
}

export async function isOdaygaSomewhere(userId: string) {
  return !!(await db.group.findUnique({ where: { odaygaId: userId }, select: { id: true } }));
}

/**
 * Opens one group for an active member. Returns null for anyone else, so pages show
 * "not found" and nobody learns whether the group exists.
 */
export async function loadGroup(viewer: Viewer, groupId: string) {
  if (!/^[0-9a-f-]{36}$/.test(groupId)) return null;
  const me = await db.membership.findUnique({
    where: { groupId_userId: { groupId, userId: viewer.id } },
    include: { group: true },
  });
  if (!me || me.status !== "ACTIVE" || staffStop(me)) return null;
  const access: Access = memberAccess({ ...me, freeUntil: me.group.freeUntil, billing: billingOn() });
  // A paused member sees only the page asking them to pay. Their records are kept.
  if (access.state === "paused") return null;

  await upgradeTestKey(me.group);
  const { cipher, details } = openGroup(me.group);
  const [rows] = await Promise.all([
    db.membership.findMany({
      where: { groupId, status: "ACTIVE" },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
    }),
    logViewAtMostEvery(viewer.id, groupId),
  ]);
  const photos = await db.user.findMany({ where: { id: { in: rows.map((m) => m.userId) } }, select: { id: true, image: true } });
  const photoOf = new Map(photos.map((p) => [p.id, p.image]));
  const members = rows.map((m) => ({
    membershipId: m.id,
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt,
    /** Suspended by our staff. Shown to the odayga only. */
    suspended: !!m.suspendedAt,
    name: cipher.dec("display-name", m.displayNameEnc),
    image: photoOf.get(m.userId) ?? null,
  }));

  // Staff are giving the group to a member because the odayga cannot be reached (src/lib/staff-groups.ts).
  const next = members.find((m) => m.membershipId === me.group.newHeadId);
  const takeover = next && me.group.newHeadFrom ? { name: next.name, from: me.group.newHeadFrom } : null;

  return { group: details, takeover, cipher, me: { membershipId: me.id, role: me.role, access }, members, feeDue: feeDue(me.group) };
}
export type LoadedGroup = NonNullable<Awaited<ReturnType<typeof loadGroup>>>;

/** Views are logged, but at most once per half hour per person and group, so the log stays readable. */
async function logViewAtMostEvery(userId: string, groupId: string) {
  const since = new Date(Date.now() - VIEW_LOG_MINUTES * 60_000);
  const recent = await db.auditLog.findFirst({
    where: { actorId: userId, targetId: groupId, action: "group.viewed", at: { gte: since } },
    select: { id: true },
  });
  if (!recent) await audit({ action: "group.viewed", actorId: userId, targetType: "group", targetId: groupId });
}

// ---------- creating and editing ----------

function cleanText(value: string, [min, max]: readonly [number, number], label: string) {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length < min) throw new GroupError(`${label} needs at least ${min} characters.`);
  if (text.length > max) throw new GroupError(`${label} can be at most ${max} characters.`);
  return text;
}

/**
 * The odayga must have two-step login on (Dahir, 26 Dec 2026: required for the head only,
 * with a code by email and "trust this phone for 30 days"). Read fresh, not from the session.
 */
export async function requireTwoStep(userId: string, message: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { twoFactorEnabled: true } });
  if (!user?.twoFactorEnabled) throw new GroupError(message);
}

export const TWO_STEP_TO_MANAGE = "Switch on two-step login under Security to manage your group.";

export async function createGroup(viewer: Viewer, input: { name: string; purpose: string; goal: string }) {
  await requireTwoStep(viewer.id, "Switch on two-step login before you open a group.");
  const name = cleanText(input.name, LIMITS.name, "The group name");
  const purpose = cleanText(input.purpose, LIMITS.purpose, "The purpose");
  const goal = parsePounds(input.goal);
  if (await isOdaygaSomewhere(viewer.id)) throw new GroupError("You already run a group. Each odayga runs one group.");

  const id = randomUUID();
  const { key, wrapped } = newGroupKey(id);
  const c = groupCipher(id, key);
  const now = new Date();
  const freeUntil = new Date(now);
  freeUntil.setMonth(freeUntil.getMonth() + 1);

  try {
    await db.$transaction([
      db.group.create({
        data: {
          id,
          wrappedKey: wrapped,
          nameEnc: c.enc("name", name),
          purposeEnc: c.enc("purpose", purpose),
          goalEnc: c.enc("goal", goal === null ? "" : String(goal)),
          odaygaId: viewer.id,
          freeUntil,
        },
      }),
      db.membership.create({
        data: {
          groupId: id,
          userId: viewer.id,
          role: "ODAYGA",
          displayNameEnc: c.enc("display-name", viewer.name),
          consentAt: now,
        },
      }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new GroupError("You already run a group. Each odayga runs one group.");
    }
    throw error;
  }
  await audit({ action: "group.created", actorId: viewer.id, targetType: "group", targetId: id });
  return id;
}

async function requireOdayga(viewer: Viewer, groupId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded || loaded.me.role !== "ODAYGA") throw new GroupError("Only the odayga can do this.");
  await requireTwoStep(viewer.id, TWO_STEP_TO_MANAGE);
  return loaded;
}

export async function updateGroup(viewer: Viewer, groupId: string, input: { name: string; purpose: string; goal: string }) {
  const { cipher } = await requireOdayga(viewer, groupId);
  const name = cleanText(input.name, LIMITS.name, "The group name");
  const purpose = cleanText(input.purpose, LIMITS.purpose, "The purpose");
  const goal = parsePounds(input.goal);
  await db.group.update({
    where: { id: groupId },
    data: {
      nameEnc: cipher.enc("name", name),
      purposeEnc: cipher.enc("purpose", purpose),
      goalEnc: cipher.enc("goal", goal === null ? "" : String(goal)),
    },
  });
  await audit({ action: "group.updated", actorId: viewer.id, targetType: "group", targetId: groupId });
}

// ---------- invites ----------

/**
 * An invite is for one person (Dahir, 26 Dec 2026). The odayga writes their name and email; the link opens
 * only for someone signed in with that email, and works once. Anyone else who gets the link learns nothing
 * about the group. The name and email are encrypted, and emptied once the invite is over.
 */

export const INVITES_A_DAY = 100;
const OVER = { emailEnc: null, nameEnc: null };
const expired = () => new GroupError("This invite link has expired or was replaced. Ask the odayga for a new one.");

const sameEmail = (text: string) => text.trim().toLowerCase();

/** "amina@example.com" → "a•••@example.com": enough for the right person to know which email to use. */
export function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, 1)}•••${email.slice(at)}`;
}

const openNow = () => ({ revokedAt: null, usedAt: null, emailEnc: { not: null }, expiresAt: { gt: new Date() } });

/** Invites nobody has used yet, newest first, for the odayga to send again or switch off. */
export async function openInvites({ group, cipher, me }: LoadedGroup) {
  if (me.role !== "ODAYGA") return [];
  const rows = await db.invite.findMany({ where: { groupId: group.id, ...openNow() }, orderBy: { createdAt: "desc" } });
  return rows.map((i) => ({
    id: i.id,
    token: cipher.dec("invite", i.tokenEnc),
    email: cipher.dec("invite-email", i.emailEnc!),
    name: i.nameEnc ? cipher.dec("invite-name", i.nameEnc) : "",
    expiresAt: i.expiresAt,
  }));
}

/** Forgets the names and emails of people who never answered. */
export async function forgetExpiredInvites() {
  await db.invite.updateMany({ where: { expiresAt: { lte: new Date() }, emailEnc: { not: null } }, data: OVER });
}

/** An invite for one person. An earlier one for the same email stops working. */
export async function createInvite(viewer: Viewer, groupId: string, person: { name: string; email: string }) {
  const loaded = await requireOdayga(viewer, groupId);
  const { cipher } = loaded;
  if (loaded.feeDue) throw new GroupError("Pay the £10 to open the group first. Then you can invite people.");
  const name = cleanText(person.name, LIMITS.inviteName, "The name");
  const email = sameEmail(person.email);
  if (!z.email().max(200).safeParse(email).success) throw new GroupError("Write the person's email address, such as amina@example.com.");

  // Only this group's own members are looked at, so nobody can find out who else uses Qaaraan Pay.
  const known = await db.user.findUnique({ where: { email }, select: { id: true } });
  const member = known && (await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: known.id } } }));
  if (member?.status === "ACTIVE") throw new GroupError("That person is already in your group.");
  if (member?.status === "REMOVED") throw new GroupError("That person was removed from your group, so they cannot be invited again.");

  const now = new Date();
  const today = await db.invite.count({ where: { groupId, createdAt: { gt: new Date(now.getTime() - 86_400_000) } } });
  if (today >= INVITES_A_DAY) throw new GroupError("You have made too many invites today. Try again tomorrow.");

  await forgetExpiredInvites();
  const earlier = (await openInvites(loaded)).filter((i) => i.email === email).map((i) => i.id);
  const { token, hash } = newInviteToken();
  await db.$transaction([
    db.invite.updateMany({ where: { id: { in: earlier }, groupId }, data: { revokedAt: now, ...OVER } }),
    db.invite.create({
      data: {
        groupId,
        tokenHash: hash,
        tokenEnc: cipher.enc("invite", token),
        emailEnc: cipher.enc("invite-email", email),
        nameEnc: cipher.enc("invite-name", name),
        createdById: viewer.id,
        expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000),
      },
    }),
  ]);
  await audit({ action: "group.invite_created", actorId: viewer.id, targetType: "group", targetId: groupId });
  return token;
}

export async function cancelInvite(viewer: Viewer, groupId: string, inviteId: string) {
  await requireOdayga(viewer, groupId);
  const done = await db.invite.updateMany({ where: { id: inviteId, groupId, revokedAt: null, usedAt: null }, data: { revokedAt: new Date(), ...OVER } });
  if (done.count !== 1) throw new GroupError("That invite is no longer waiting.");
  await audit({ action: "group.invite_revoked", actorId: viewer.id, targetType: "group", targetId: groupId });
}

/**
 * What a link means for the person holding it. Only the person it was made for, signed in with that email,
 * gets anything about the group ("ready"). Everyone else gets at most a hint of which email to use.
 */
export async function readInvite(viewer: Viewer | null, token: string) {
  const bad = { state: "bad" as const };
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return bad;
  const invite = await db.invite.findUnique({ where: { tokenHash: hashToken(token) }, include: { group: true } });
  if (!invite || invite.group.suspendedAt || invite.group.removedAt) return bad;
  const { groupId } = invite;
  const mine = viewer && (await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } } }));
  // They tapped their own link again after joining: take them to the group.
  if (mine?.status === "ACTIVE" && invite.usedById === viewer?.id) return { state: "member" as const, groupId };
  if (invite.revokedAt || invite.usedAt || !invite.emailEnc || invite.expiresAt <= new Date()) return bad;

  const { cipher, details } = openGroup(invite.group);
  const email = cipher.dec("invite-email", invite.emailEnc);
  if (!viewer) return { state: "signIn" as const, hint: maskEmail(email) };
  if (sameEmail(viewer.email) !== email) return { state: "otherEmail" as const, hint: maskEmail(email) };
  if (mine?.status === "ACTIVE") return { state: "member" as const, groupId };

  const [odayga, memberCount] = await Promise.all([
    db.membership.findFirst({ where: { groupId, role: "ODAYGA", status: "ACTIVE" } }),
    db.membership.count({ where: { groupId, status: "ACTIVE" } }),
  ]);
  return {
    state: "ready" as const,
    inviteId: invite.id,
    groupId,
    groupName: details.name,
    odaygaName: odayga ? cipher.dec("display-name", odayga.displayNameEnc) : "",
    memberCount,
    cipher,
    feeDue: feeDue(invite.group),
    before: mine,
  };
}

export async function joinGroup(viewer: Viewer, token: string, consent: boolean) {
  if (!consent) throw new GroupError("Tick the box to agree before you join.");
  const invite = await readInvite(viewer, token);
  if (invite.state === "member") return invite.groupId;
  if (invite.state === "otherEmail") throw new GroupError("This invite is for a different email address. Sign in with the email it was made for.");
  if (invite.state !== "ready") throw expired();
  const { groupId, cipher, before } = invite;
  if (invite.feeDue) throw new GroupError("This group is not open yet. Ask the odayga to finish opening it.");
  if (before?.status === "REMOVED" && before.staffRemovedAt) throw new GroupError("Qaaraan Pay removed you from this group. Contact support.");
  if (before?.status === "REMOVED") throw new GroupError("The odayga removed you from this group. Speak to them first.");

  const now = new Date();
  const data = { status: "ACTIVE" as const, role: "MEMBER" as const, displayNameEnc: cipher.enc("display-name", viewer.name), consentAt: now };
  await db.$transaction(async (tx) => {
    // Taken first, and only if nobody has: the same link pressed twice at once lets one through.
    const taken = await tx.invite.updateMany({
      where: { id: invite.inviteId, ...openNow() },
      data: { usedAt: now, usedById: viewer.id, ...OVER },
    });
    if (taken.count !== 1) throw expired();
    if (before) await tx.membership.update({ where: { id: before.id }, data: { ...data, joinedAt: now, endedAt: null } });
    else await tx.membership.create({ data: { ...data, groupId, userId: viewer.id } });
  });
  await audit({ action: before ? "group.rejoined" : "group.joined", actorId: viewer.id, targetType: "group", targetId: groupId });
  return groupId;
}

// ---------- leaving, removing, handing over ----------

export async function leaveGroup(viewer: Viewer, groupId: string) {
  // Not loadGroup: someone paused for not paying cannot open the group, but may always leave it.
  const me = await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } }, include: { group: true } });
  if (!me || me.status !== "ACTIVE" || staffStop(me)) throw new GroupError("You are not in this group.");
  if (me.role === "ODAYGA") throw new GroupError("Hand the group over to another member before you leave.");
  await stopMonthly(me);
  await db.membership.update({ where: { id: me.id }, data: { status: "LEFT", endedAt: new Date() } });
  await audit({ action: "group.left", actorId: viewer.id, targetType: "group", targetId: groupId });
}

export async function removeMember(viewer: Viewer, groupId: string, membershipId: string, reason: string) {
  const { cipher, members } = await requireOdayga(viewer, groupId);
  const target = members.find((m) => m.membershipId === membershipId);
  if (!target) throw new GroupError("That person is not in the group.");
  if (target.role === "ODAYGA") throw new GroupError("The odayga cannot be removed.");
  const text = cleanText(reason, LIMITS.reason, "The reason");
  await stopMonthly(await db.membership.findUniqueOrThrow({ where: { id: membershipId } }));
  await db.membership.update({
    where: { id: membershipId },
    data: { status: "REMOVED", endedAt: new Date(), removedReasonEnc: cipher.enc("removed-reason", text) },
  });
  await audit({ action: "group.member_removed", actorId: viewer.id, targetType: "group", targetId: groupId });
}

export async function handOver(viewer: Viewer, groupId: string, membershipId: string) {
  const { members } = await requireOdayga(viewer, groupId);
  const target = members.find((m) => m.membershipId === membershipId && m.role === "MEMBER");
  if (!target) throw new GroupError("Choose a member of this group.");
  if (target.suspended) throw new GroupError("Qaaraan Pay has suspended this member, so they cannot run the group.");
  if (await isOdaygaSomewhere(target.userId)) throw new GroupError("That member already runs another group.");

  await switchHead(groupId, viewer.id, target.membershipId);
  await audit({ action: "group.handed_over", actorId: viewer.id, targetType: "group", targetId: groupId });
}

/**
 * Makes a member the odayga, and the odayga a member. The caller has checked that this is allowed.
 * The odayga never pays the £1, so the new one's is cancelled; the old one gets the usual 7 days to set theirs up.
 */
export async function switchHead(groupId: string, fromUserId: string, toMembershipId: string, onlyIfPlanned = false) {
  const to = await db.membership.findUniqueOrThrow({ where: { id: toMembershipId } });
  await stopMonthly(to);
  const now = new Date();
  try {
    await db.$transaction(async (tx) => {
      const moved = await tx.group.updateMany({ where: { id: groupId, odaygaId: fromUserId, ...(onlyIfPlanned ? { newHeadId: toMembershipId } : {}) }, data: { odaygaId: to.userId, newHeadId: null, newHeadFrom: null } });
      const joined = await tx.membership.updateMany({ where: { id: to.id, groupId, status: "ACTIVE", role: "MEMBER" }, data: { role: "ODAYGA" } });
      if (moved.count !== 1 || joined.count !== 1) throw new GroupError("Choose a member of this group.");
      await tx.membership.update({ where: { groupId_userId: { groupId, userId: fromUserId } }, data: { role: "MEMBER" } });
      if (billingOn()) {
        await tx.membership.updateMany({ where: { groupId, userId: fromUserId, OR: [{ paidUntil: null }, { paidUntil: { lt: now } }] }, data: { paidUntil: now } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new GroupError("That member already runs another group.");
    throw error;
  }
}

/** The odayga is still here: stops our staff giving the group to someone else. Needs no two-step login, so nothing stands in the way. */
export async function keepHead(viewer: Viewer, groupId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded || loaded.me.role !== "ODAYGA") throw new GroupError("Only the odayga can do this.");
  const stopped = await db.group.updateMany({ where: { id: groupId, odaygaId: viewer.id, newHeadId: { not: null } }, data: { newHeadId: null, newHeadFrom: null } });
  if (stopped.count) await audit({ action: "group.head_kept", actorId: viewer.id, targetType: "group", targetId: groupId });
}
