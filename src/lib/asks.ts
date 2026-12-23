import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError, type LoadedGroup } from "@/lib/groups";
import { parseAmount, requireOdayga } from "@/lib/money";

/**
 * "Each member pays £20": the odayga writes an amount, and everyone or only the chosen members see it on the group's Home at once.
 * It is a request only. It moves no money and is never counted in the statement or the balance.
 */
export async function askToPay(viewer: Viewer, groupId: string, input: { amount: string; what: string; dueOn: string; to: "everyone" | string[] }) {
  const { cipher, members, me } = await requireOdayga(viewer, groupId);
  const amount = parseAmount(input.amount);
  const what = input.what.trim().replace(/\s+/g, " ");
  if (what.length < 2 || what.length > 140) throw new GroupError("The description must be 2 to 140 characters.");
  let dueOn: Date | null = null;
  if (input.dueOn) {
    dueOn = new Date(`${input.dueOn}T00:00:00Z`);
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueOn) || Number.isNaN(dueOn.getTime()) || input.dueOn < today) {
      throw new GroupError("Choose today or a later date.");
    }
  }
  const to = input.to === "everyone" ? [] : [...new Set(input.to)];
  const others = new Set(members.filter((m) => m.membershipId !== me.membershipId).map((m) => m.membershipId));
  if (input.to !== "everyone" && (!to.length || to.some((id) => !others.has(id)))) throw new GroupError("Choose a member of this group.");
  const ask = await db.paymentAsk.create({
    data: { groupId, createdById: viewer.id, amountEnc: cipher.enc("amount", String(amount)), whatEnc: cipher.enc("description", what), dueOn, toMembershipIds: to },
    select: { id: true },
  });
  await audit({ action: "ask.sent", actorId: viewer.id, targetType: "group", targetId: groupId });
  return ask.id;
}

/** Takes the request off everyone's Home. */
export async function closeAsk(viewer: Viewer, groupId: string, askId: string) {
  await requireOdayga(viewer, groupId);
  const done = await db.paymentAsk.updateMany({ where: { id: askId, groupId, closedAt: null }, data: { closedAt: new Date() } });
  if (done.count !== 1) throw new GroupError("That line was not found.");
  await audit({ action: "ask.closed", actorId: viewer.id, targetType: "group", targetId: groupId });
}

/** What this person may see now, newest first: the odayga sees all; a member sees requests to everyone and to them. */
export async function openAsks({ group, cipher, me, members }: LoadedGroup) {
  const rows = await db.paymentAsk.findMany({ 
    where: {
      groupId: group.id,
      closedAt: null,
      ...(me.role === "ODAYGA" ? {} : { OR: [{ toMembershipIds: { isEmpty: true } }, { toMembershipIds: { has: me.membershipId } }] }),
    },
    orderBy: { createdAt: "desc" },
  });
  const names = new Map(members.map((m) => [m.membershipId, m.name]));
  return rows.map((a) => ({
    id: a.id,
    amount: Number(cipher.dec("amount", a.amountEnc)),
    what: cipher.dec("description", a.whatEnc),
    dueOn: a.dueOn,
    everyone: a.toMembershipIds.length === 0,
    /** Who was chosen, for the odayga only. A member is not told who else was asked. */
    to: me.role === "ODAYGA" ? a.toMembershipIds.map((id) => names.get(id) ?? "Former member") : [],
  }));
}
