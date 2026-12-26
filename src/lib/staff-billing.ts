import "server-only";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { billingOn } from "@/lib/billing";
import { allowed } from "@/lib/roles";

/**
 * Payment status for the staff screens. Reads only billing columns (dates and Stripe status),
 * never a group's name, members, money, proof or chat. Which group someone is in is not shown.
 */
export async function billingStatus(viewer: Viewer, userIds: string[]) {
  if (!allowed(viewer, "accounts.list") || !userIds.length) return new Map<string, string>();
  const [groups, memberships, users] = await Promise.all([
    db.group.findMany({ where: { odaygaId: { in: userIds } }, select: { odaygaId: true, feePaidAt: true } }),
    db.membership.findMany({
      where: { userId: { in: userIds }, role: "MEMBER", status: "ACTIVE" },
      select: { userId: true, subscriptionStatus: true, paidUntil: true },
    }),
    db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, stripeCustomerId: true } }),
  ]);
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
  const out = new Map<string, string>();
  for (const id of userIds) {
    const parts: string[] = [];
    const g = groups.find((x) => x.odaygaId === id);
    if (g) parts.push(g.feePaidAt ? `odayga, £10 paid ${day(g.feePaidAt)}` : billingOn() ? "odayga, £10 not paid" : "odayga (payments off)");
    const mine = memberships.filter((m) => m.userId === id);
    if (mine.length) {
      const paying = mine.filter((m) => m.subscriptionStatus === "active" || m.subscriptionStatus === "trialing").length;
      parts.push(`member of ${mine.length} ${mine.length === 1 ? "group" : "groups"}, paying in ${paying}`);
    }
    if (users.find((u) => u.id === id)?.stripeCustomerId) parts.push("has a Stripe customer");
    out.set(id, parts.join(" · ") || "no groups");
  }
  return out;
}

/** Who runs a group and who is a member of one, by account. Not which group. */
export async function groupPlaces() {
  const [groups, memberships] = await Promise.all([
    db.group.findMany({ where: { removedAt: null }, select: { odaygaId: true } }),
    db.membership.findMany({ where: { status: "ACTIVE", role: "MEMBER" }, select: { userId: true }, distinct: ["userId"] }),
  ]);
  return { heads: new Set(groups.map((g) => g.odaygaId)), members: new Set(memberships.map((m) => m.userId)) };
}

/** Does this person run a group that has other people in it? */
export async function leadsOthers(userId: string) {
  return (await db.membership.count({ where: { group: { odaygaId: userId }, status: "ACTIVE", userId: { not: userId } } })) > 0;
}
