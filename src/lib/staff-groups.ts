import "server-only";
import { audit } from "@/lib/audit";
import { billingOn, FEE_PENCE, memberAccess, MONTHLY_PENCE, stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { groupCode, isOdaygaSomewhere, switchHead } from "@/lib/groups";
import { memberReference } from "@/lib/money";
import { noticeNewHead, noticeStaffAction } from "@/lib/notices";
import { allowed } from "@/lib/roles";
import { StaffError } from "@/lib/staff";
import { groupNames } from "@/lib/staff-names";

/**
 * Groups for the staff screens: who has paid Qaaraan Pay's fees, and suspending or removing.
 * Reads dates and Stripe status only. It never opens a group's savings, proof or chat: a group is
 * known by its code and its odayga's email, a member by the payment reference they already see in
 * the app. Names come from staff-names.ts, for staff with groups.names only. A test checks that no
 * encrypted field is read here.
 */

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

const MEMBER_FIELDS = {
  id: true,
  userId: true,
  role: true,
  status: true,
  joinedAt: true,
  paidUntil: true,
  subscriptionStatus: true,
  suspendedAt: true,
  staffRemovedAt: true,
  staffReason: true,
} as const;

const GROUP_FIELDS = {
  id: true,
  createdAt: true,
  odaygaId: true,
  freeUntil: true,
  feePaidAt: true,
  suspendedAt: true,
  removedAt: true,
  staffReason: true,
  newHeadId: true,
  newHeadFrom: true,
  memberships: { select: MEMBER_FIELDS, orderBy: { joinedAt: "asc" } },
} as const;

export type GroupState = "open" | "suspended" | "removed";
export type Tone = "good" | "bad" | "plain";
export const GROUP_FILTERS = ["all", "paid", "unpaid", "suspended", "removed"] as const;
export type GroupFilter = (typeof GROUP_FILTERS)[number];

type Row = NonNullable<Awaited<ReturnType<typeof readGroup>>>;
const readGroup = (id: string) => db.group.findUnique({ where: { id }, select: GROUP_FIELDS });

/** One member's £1 a month, in words. */
function memberPayment(m: Row["memberships"][number], freeUntil: Date, billing: boolean): { text: string; tone: Tone; owes: boolean } {
  const a = memberAccess({ ...m, freeUntil, billing });
  switch (a.state) {
    case "odayga":
      return { text: "Group head, never pays the £1", tone: "plain", owes: false };
    case "off":
      return { text: "Nothing to pay yet", tone: "plain", owes: false };
    case "paid":
      return { text: `Paid until ${day(a.until)}`, tone: "good", owes: false };
    case "free":
      return { text: `Free until ${day(a.until)}`, tone: "plain", owes: false };
    case "due":
      return { text: `Not paid. Must pay by ${day(a.payBy)}`, tone: "bad", owes: true };
    case "paused":
      return { text: `Not paid. Paused since ${day(a.since)}`, tone: "bad", owes: true };
  }
}

function summary(g: Row) {
  const billing = billingOn();
  const active = g.memberships.filter((m) => m.status === "ACTIVE");
  const members = active.filter((m) => m.role === "MEMBER");
  const owing = members.filter((m) => memberPayment(m, g.freeUntil, billing).owes).length;
  const paying = members.filter((m) => billing && memberPayment(m, g.freeUntil, billing).tone === "good").length;
  const state: GroupState = g.removedAt ? "removed" : g.suspendedAt ? "suspended" : "open";
  const feeOwed = billing && !g.feePaidAt;
  const payment: { text: string; tone: Tone } = !billing
    ? { text: "Payments are off", tone: "plain" }
    : feeOwed
      ? { text: "£10 not paid", tone: "bad" }
      : owing
        ? { text: `${owing} of ${members.length} ${members.length === 1 ? "member" : "members"} ${owing === 1 ? "has" : "have"} not paid`, tone: "bad" }
        : { text: "All paid", tone: "good" };
  return {
    id: g.id,
    code: groupCode(g.id),
    opened: g.createdAt,
    state,
    since: g.removedAt ?? g.suspendedAt,
    reason: g.staffReason,
    fee: g.feePaidAt ? `£10 paid ${day(g.feePaidAt)}` : billing ? "£10 not paid" : "£10 not charged (payments are off)",
    feeOwed,
    people: active.length,
    references: active.map((m) => memberReference(m.id)),
    paying,
    owing,
    unpaid: feeOwed || owing > 0,
    payment,
  };
}
/** `name` only for staff who may see names; `found` is who matched a search, when that was a member. */
export type GroupSummary = ReturnType<typeof summary> & { headEmail: string; name?: string; found?: string };

// ponytail: reads every group's billing dates each time; move the sums into SQL past a few thousand groups.
async function allGroups(): Promise<GroupSummary[]> {
  const rows = await db.group.findMany({ select: GROUP_FIELDS, orderBy: { createdAt: "desc" } });
  const heads = await db.user.findMany({ where: { id: { in: rows.map((g) => g.odaygaId) } }, select: { id: true, email: true } });
  const emailOf = new Map(heads.map((u) => [u.id, u.email]));
  return rows.map((g) => ({ ...summary(g), headEmail: emailOf.get(g.odaygaId) ?? "" }));
}

const inFilter: Record<GroupFilter, (g: GroupSummary) => boolean> = {
  all: (g) => g.state !== "removed",
  paid: (g) => g.state === "open" && billingOn() && !g.unpaid,
  unpaid: (g) => g.state === "open" && g.unpaid,
  suspended: (g) => g.state === "suspended",
  removed: (g) => g.state === "removed",
};

export async function listGroups(viewer: Viewer, search: string, filter: GroupFilter, page: number) {
  if (!allowed(viewer, "groups.view")) throw new StaffError("Not allowed.");
  const take = 25;
  const q = search.toLowerCase();
  const [all, names] = await Promise.all([allGroups(), groupNames(viewer)]);
  const has = (text: string | undefined) => !!text && text.toLowerCase().includes(q);
  const found = all.flatMap((group): GroupSummary[] => {
    const n = names.get(group.id);
    const g = { ...group, name: n?.group };
    if (!q || has(g.name) || has(g.headEmail) || has(g.code)) return [g];
    const people = [...(n?.members.values() ?? [])].filter(has);
    const references = g.references.filter(has);
    return people.length || references.length ? [{ ...g, found: [...people, ...references].slice(0, 3).join(", ") }] : [];
  });
  const counts = Object.fromEntries(GROUP_FILTERS.map((f) => [f, found.filter(inFilter[f]).length])) as Record<GroupFilter, number>;
  const rows = found.filter(inFilter[filter]);
  await audit({ action: "staff.viewed_groups", actorId: viewer.id, detail: { page, filter, searched: !!search, names: names.size > 0 } });
  return { rows: rows.slice((page - 1) * take, page * take), counts, pages: Math.max(1, Math.ceil(rows.length / take)) };
}

/** Counts, and who is late with Qaaraan Pay's own fees. Groups' savings are not in here. */
export async function groupTotals(viewer: Viewer) {
  if (!allowed(viewer, "groups.view")) throw new StaffError("Not allowed.");
  const groups = await allGroups();
  const count = (f: GroupFilter) => groups.filter(inFilter[f]).length;
  const live = groups.filter((g) => g.state === "open");
  const late = live.filter((g) => g.unpaid).slice(0, 5);
  const names = await groupNames(viewer, late.map((g) => g.id));
  const sum = (pick: (g: GroupSummary) => number) => live.reduce((n, g) => n + pick(g), 0);
  return {
    billing: billingOn(),
    all: count("all"),
    paid: count("paid"),
    unpaid: count("unpaid"),
    suspended: count("suspended"),
    removed: count("removed"),
    paying: sum((g) => g.paying),
    monthlyPence: sum((g) => g.paying) * MONTHLY_PENCE,
    owing: sum((g) => g.owing),
    /** The £10s not paid, and one £1 for each late member. */
    latePence: sum((g) => (g.feeOwed ? FEE_PENCE : 0) + g.owing * MONTHLY_PENCE),
    toChase: late.map((g) => ({ ...g, name: names.get(g.id)?.group })),
  };
}

export async function staffGroup(viewer: Viewer, groupId: string) {
  if (!allowed(viewer, "groups.view")) throw new StaffError("Not allowed.");
  const g = await readGroup(groupId);
  if (!g) return null;
  const head = await db.user.findUnique({ where: { id: g.odaygaId }, select: { email: true } });
  const names = (await groupNames(viewer, [groupId])).get(groupId);
  await audit({ action: "staff.viewed_groups", actorId: viewer.id, detail: { group: groupCode(groupId), names: !!names } });
  return {
    ...summary(g),
    name: names?.group,
    headEmail: head?.email ?? "",
    headChange: g.newHeadId && g.newHeadFrom ? { member: names?.members.get(g.newHeadId) ?? memberReference(g.newHeadId), from: g.newHeadFrom, ready: g.newHeadFrom <= new Date() } : null,
    members: g.memberships
      .filter((m) => m.status === "ACTIVE" || m.staffRemovedAt)
      .map((m) => ({
        id: m.id,
        /** Only for staff who may delete accounts: the page needs it for that button. */
        userId: allowed(viewer, "accounts.delete") ? m.userId : null,
        reference: memberReference(m.id),
        name: names?.members.get(m.id),
        head: m.role === "ODAYGA",
        joined: m.joinedAt,
        payment: memberPayment(m, g.freeUntil, billingOn()),
        state: (m.staffRemovedAt ? "removed" : m.suspendedAt ? "suspended" : "open") as GroupState,
        reason: m.staffReason,
      })),
  };
}

// ---------- suspend, remove, switch back on ----------

export type StaffMove = "suspend" | "remove" | "restore";

function checkMove(viewer: Viewer, move: StaffMove, now: GroupState, reason: string) {
  // Bringing back something removed needs the permission to remove.
  const needs = move === "remove" || now === "removed" ? "groups.remove" : "groups.suspend";
  if (!allowed(viewer, needs)) throw new StaffError("Your role cannot do this.");
  if (move === "restore" ? now === "open" : now === "removed" || (move === "suspend" && now === "suspended")) {
    throw new StaffError("This was already changed. Load the page again.");
  }
  const text = reason.trim().replace(/\s+/g, " ").slice(0, 200);
  if (move !== "restore" && text.length < 5) throw new StaffError("Write a reason of at least 5 characters.");
  return text;
}

type Sub = { id: string; subscriptionId: string | null; subscriptionStatus: string | null };
const LIVE_SUB = new Set(["active", "trialing", "past_due"]);

/**
 * A whole group suspended: Stripe stops collecting its members' £1, as they did nothing wrong.
 * One member suspended: their £1 a month carries on until they are removed (Dahir, 26 Dec 2026), so
 * moveMember calls this only to remove. Removed: the £1 a month is cancelled. Runs before our own change, and is safe to run twice,
 * so if Stripe fails nothing is half done and staff can press the button again.
 */
async function moveSubscriptions(members: Sub[], move: StaffMove) {
  if (!billingOn()) return;
  for (const m of members) {
    if (!m.subscriptionId || !LIVE_SUB.has(m.subscriptionStatus ?? "")) continue;
    try {
      if (move === "remove") {
        await stripe().subscriptions.cancel(m.subscriptionId);
        await db.membership.update({ where: { id: m.id }, data: { subscriptionStatus: "canceled" } });
      } else if (move === "suspend") {
        await stripe().subscriptions.update(m.subscriptionId, { pause_collection: { behavior: "void" } });
      } else {
        const sub = await stripe().subscriptions.update(m.subscriptionId, { pause_collection: "" });
        // Bills that fell due while suspended were cancelled by us, so the member is covered until the next one.
        const until = Math.max(0, ...sub.items.data.map((i) => i.current_period_end));
        if (sub.status === "active" && until) await db.membership.update({ where: { id: m.id }, data: { paidUntil: new Date(until * 1000) } });
      }
    } catch (error) {
      console.error(`[stripe] staff ${move} failed: ${(error as Error).message}`);
      throw new StaffError("Stripe did not answer, so this is not finished. Press the button again in a minute.");
    }
  }
}

const SUB_FIELDS = { id: true, subscriptionId: true, subscriptionStatus: true } as const;

export async function moveGroup(viewer: Viewer, groupId: string, move: StaffMove, reason: string) {
  const g = await db.group.findUnique({ where: { id: groupId }, select: { odaygaId: true, suspendedAt: true, removedAt: true } });
  if (!g || !allowed(viewer, "groups.view")) throw new StaffError("That group was not found.");
  const text = checkMove(viewer, move, g.removedAt ? "removed" : g.suspendedAt ? "suspended" : "open", reason);
  const members = await db.membership.findMany({ where: { groupId, status: "ACTIVE" }, select: SUB_FIELDS });
  await moveSubscriptions(members, move);
  const now = new Date();
  await db.group.update({
    where: { id: groupId },
    data:
      move === "restore"
        ? { suspendedAt: null, removedAt: null, staffReason: null }
        : { suspendedAt: move === "suspend" ? now : null, removedAt: move === "remove" ? now : null, staffReason: text },
  });
  const action = ({ suspend: "staff.group_suspended", remove: "staff.group_removed", restore: "staff.group_restored" } as const)[move];
  await audit({ action, actorId: viewer.id, targetType: "group", targetId: groupId, detail: { group: groupCode(groupId), ...(text ? { reason: text } : {}) } });
  await noticeStaffAction(g.odaygaId, groupId, "group", move);
}

export async function moveMember(viewer: Viewer, groupId: string, membershipId: string, move: StaffMove, reason: string) {
  const m = await db.membership.findUnique({
    where: { id: membershipId },
    select: { ...SUB_FIELDS, groupId: true, userId: true, role: true, status: true, suspendedAt: true, staffRemovedAt: true },
  });
  // Someone who left, or whom the odayga removed, is not ours to bring back.
  if (!m || m.groupId !== groupId || !allowed(viewer, "groups.view") || (m.status !== "ACTIVE" && !m.staffRemovedAt)) throw new StaffError("That member was not found.");
  if (m.role === "ODAYGA") throw new StaffError("This is the group head. Suspend or remove the whole group instead.");
  const text = checkMove(viewer, move, m.staffRemovedAt ? "removed" : m.suspendedAt ? "suspended" : "open", reason);
  if (move === "remove") await moveSubscriptions([m], move);
  const now = new Date();
  await db.membership.update({
    where: { id: membershipId },
    data:
      move === "restore"
        ? { status: "ACTIVE", endedAt: null, suspendedAt: null, staffRemovedAt: null, staffReason: null }
        : move === "suspend"
          ? { suspendedAt: now, staffReason: text }
          : { status: "REMOVED", endedAt: now, suspendedAt: null, staffRemovedAt: now, staffReason: text },
  });
  const action = ({ suspend: "staff.member_suspended", remove: "staff.member_removed", restore: "staff.member_restored" } as const)[move];
  await audit({ action, actorId: viewer.id, targetType: "group", targetId: groupId, detail: { group: groupCode(groupId), member: memberReference(membershipId), ...(text ? { reason: text } : {}) } });
  await noticeStaffAction(m.userId, groupId, "member", move);
}

// ---------- a new head, when the group head cannot be reached ----------

export const HEAD_WAIT_DAYS = 7;

const HEAD_FIELDS = { odaygaId: true, suspendedAt: true, removedAt: true, newHeadId: true, newHeadFrom: true } as const;

async function headGroup(viewer: Viewer, groupId: string) {
  if (!allowed(viewer, "groups.head")) throw new StaffError("Your role cannot do this.");
  const g = await db.group.findUnique({ where: { id: groupId }, select: HEAD_FIELDS });
  if (!g) throw new StaffError("That group was not found.");
  return g;
}

/** The member who takes over: in the group, not stopped or locked, not the head of another group, and never the staff member doing it. */
async function readyToLead(viewer: Viewer, groupId: string, membershipId: string) {
  const m = await db.membership.findUnique({ where: { id: membershipId }, select: { groupId: true, userId: true, role: true, status: true, suspendedAt: true } });
  if (!m || m.groupId !== groupId || m.status !== "ACTIVE" || m.role !== "MEMBER") throw new StaffError("That member was not found.");
  if (m.userId === viewer.id) throw new StaffError("You cannot make yourself the group head. Ask another member of staff.");
  const user = await db.user.findUnique({ where: { id: m.userId }, select: { lockedAt: true } });
  if (m.suspendedAt || !user || user.lockedAt) throw new StaffError("This member is suspended or locked, so they cannot run the group.");
  if (await isOdaygaSomewhere(m.userId)) throw new StaffError("This member already runs another group.");
  return m;
}

/** Starts the 7 days. The group sees it, the head and the member are emailed, and the head can stop it from the app. */
export async function startHeadChange(viewer: Viewer, groupId: string, membershipId: string, reason: string) {
  const g = await headGroup(viewer, groupId);
  if (g.suspendedAt || g.removedAt) throw new StaffError("Switch the group back on first.");
  const m = await readyToLead(viewer, groupId, membershipId);
  const text = reason.trim().replace(/\s+/g, " ").slice(0, 200);
  if (text.length < 5) throw new StaffError("Write a reason of at least 5 characters.");
  const from = new Date(Date.now() + HEAD_WAIT_DAYS * 86_400_000);
  const started = await db.group.updateMany({ where: { id: groupId, odaygaId: g.odaygaId, newHeadId: null }, data: { newHeadId: membershipId, newHeadFrom: from } });
  if (!started.count) throw new StaffError("This was already changed. Load the page again.");
  await audit({ action: "staff.head_change_started", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { group: groupCode(groupId), member: memberReference(membershipId), reason: text } });
  await noticeNewHead(g.odaygaId, m.userId, groupId, { from });
}

export async function stopHeadChange(viewer: Viewer, groupId: string) {
  await headGroup(viewer, groupId);
  const stopped = await db.group.updateMany({ where: { id: groupId, newHeadId: { not: null } }, data: { newHeadId: null, newHeadFrom: null } });
  if (!stopped.count) throw new StaffError("This was already changed. Load the page again.");
  await audit({ action: "staff.head_change_stopped", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { group: groupCode(groupId) } });
}

export async function finishHeadChange(viewer: Viewer, groupId: string) {
  const g = await headGroup(viewer, groupId);
  if (!g.newHeadId || !g.newHeadFrom) throw new StaffError("This was already changed. Load the page again.");
  if (g.newHeadFrom > new Date()) throw new StaffError(`The group head has until ${day(g.newHeadFrom)} to answer.`);
  if (g.suspendedAt || g.removedAt) throw new StaffError("Switch the group back on first.");
  const m = await readyToLead(viewer, groupId, g.newHeadId);
  try {
    await switchHead(groupId, g.odaygaId, g.newHeadId, true);
  } catch (error) {
    if (error instanceof GroupError) throw new StaffError(error.message);
    throw error;
  }
  await audit({ action: "staff.head_change_finished", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { group: groupCode(groupId), member: memberReference(g.newHeadId) } });
  await noticeNewHead(g.odaygaId, m.userId, groupId, "done");
}
