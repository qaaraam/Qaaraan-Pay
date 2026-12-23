import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import type { LoadedGroup } from "@/lib/groups";
import { groupMoney, requireOdayga } from "@/lib/money";

type Entry = Awaited<ReturnType<typeof groupMoney>>["entries"][number];

/**
 * Each bank statement on its own: its dates, its payments, and its start and end balance. Newest first.
 * `entries` are the group's lines from groupMoney. When the same period was added again, only the latest shows.
 */
export async function bankStatements({ group, cipher }: LoadedGroup, entries: Entry[]) {
  const rows = await db.statement.findMany({
    where: { groupId: group.id, removedAt: null, firstDate: { not: null }, lastDate: { not: null } },
    orderBy: [{ lastDate: "desc" }, { firstDate: "desc" }, { uploadedAt: "desc" }],
    include: { statementLines: { select: { entryId: true } } },
  });
  const read = (text: string | null) => {
    const value = text ? cipher.dec("closing-balance", text) : "";
    return value ? Number(value) : null;
  };
  const seen = new Set<string>();
  return rows.flatMap((s) => {
    const period = `${s.firstDate!.toISOString()} ${s.lastDate!.toISOString()}`;
    const ids = new Set(s.statementLines.map((l) => l.entryId));
    if (!ids.size || seen.has(period)) return [];
    seen.add(period);

    const mine = entries.filter((e) => ids.has(e.id));
    const total = (direction: Entry["direction"]) => mine.reduce((sum, e) => sum + (e.direction === direction ? e.amount : 0), 0);
    const totalIn = total("IN");
    const totalOut = total("OUT");
    const closing = read(s.closingBalanceEnc);
    const opening = read(s.openingBalanceEnc) ?? (closing === null ? null : closing - totalIn + totalOut);
    // The balance after each line counts from this statement's own start, not from other statements.
    let balance = opening;
    const lines = [...mine]
      .reverse()
      .map((e) => {
        if (balance !== null) balance += e.direction === "IN" ? e.amount : -e.amount;
        return { ...e, balanceAfter: balance };
      })
      .reverse();
    return [
      {
        id: s.id,
        from: s.firstDate!,
        to: s.lastDate!,
        totalIn,
        totalOut,
        opening,
        closing,
        /** The payments do not lead from the start balance to the end balance. */
        differs: closing !== null && balance !== closing,
        entries: lines,
      },
    ];
  });
}

/**
 * Where one statement does not carry on from the one before it: a month is missing between them, or they come
 * from different bank accounts. Statements that share dates are left out. `statements` are newest first.
 */
export function statementGaps(statements: Pick<Awaited<ReturnType<typeof bankStatements>>[number], "from" | "to" | "opening" | "closing">[]) {
  return statements.flatMap((next, i) => {
    const last = statements[i + 1];
    if (!last || last.closing === null || next.opening === null) return [];
    if (next.from <= last.to || next.opening === last.closing) return [];
    return [{ end: last.to, closing: last.closing, start: next.from, opening: next.opening }];
  });
}

/** Statements the odayga took out, newest first, so nothing disappears without the group knowing. */
export async function removedStatements({ group }: LoadedGroup) {
  const rows = await db.statement.findMany({
    where: { groupId: group.id, removedAt: { not: null }, firstDate: { not: null }, lastDate: { not: null } },
    orderBy: { removedAt: "desc" },
    select: { id: true, firstDate: true, lastDate: true, removedAt: true },
  });
  return rows.map((r) => ({ id: r.id, from: r.firstDate!, to: r.lastDate!, at: r.removedAt! }));
}

/**
 * Takes out a statement that was read wrongly, or that belongs to another account. Payments that came only from
 * it are deleted. Payments also on another statement stay, and accepted proofs and recorded money out go back to
 * "not on a bank statement yet". The opening balance is worked out again from the earliest statement left.
 */
export async function removeStatement(viewer: Viewer, groupId: string, statementId: string) {
  const loaded = await requireOdayga(viewer, groupId);
  const c = loaded.cipher;
  const target = await db.statement.findFirst({ where: { id: statementId, groupId, removedAt: null } });
  if (!target) throw new GroupError("That line was not found.");
  // The same period added more than once shows as one statement, so all its copies go together.
  const copies = await db.statement.findMany({
    where: { groupId, removedAt: null, firstDate: target.firstDate, lastDate: target.lastDate },
    select: { id: true },
  });
  const gone = copies.map((s) => s.id);
  const entries = await db.entry.findMany({
    where: {
      groupId,
      source: { not: "OPENING_BALANCE" },
      statementLines: { some: { statementId: { in: gone } }, none: { statementId: { notIn: gone } } },
    },
    select: { id: true, source: true, proofId: true },
  });
  const toDelete = entries.filter((e) => e.source === "STATEMENT" && !e.proofId).map((e) => e.id);
  const toRelease = entries.filter((e) => e.source !== "STATEMENT").map((e) => e.id);
  const toProof = entries.filter((e) => e.source === "STATEMENT" && e.proofId).map((e) => e.id);

  const money = await groupMoney(loaded);
  const taken = new Set(entries.map((e) => e.id));
  const left = (await bankStatements(loaded, money.entries)).filter((s) => !gone.includes(s.id) && s.opening !== null);
  const earliest = left.reduce<(typeof left)[number] | null>((first, s) => (!first || s.from < first.from ? s : first), null);
  const before = earliest
    ? money.entries.filter((e) => e.onBankStatement && e.source !== "OPENING_BALANCE" && !taken.has(e.id) && e.date < earliest.from)
    : [];
  const opening = earliest ? earliest.opening! - before.reduce((sum, e) => sum + (e.direction === "IN" ? e.amount : -e.amount), 0) : 0;
  const openingOn = earliest ? before.reduce((first, e) => (e.date < first ? e.date : first), earliest.from) : null;

  await db.$transaction(async (tx) => {
    const removed = await tx.statement.updateMany({
      where: { id: { in: gone }, removedAt: null },
      data: { removedAt: new Date(), removedById: viewer.id, closingBalanceEnc: c.enc("closing-balance", ""), openingBalanceEnc: null },
    });
    if (removed.count !== gone.length) throw new GroupError("That line was not found.");
    await tx.entry.deleteMany({ where: { id: { in: toDelete } } });
    await tx.entry.updateMany({ where: { id: { in: toRelease } }, data: { bankLineHash: null, statementId: null } });
    await tx.entry.updateMany({ where: { id: { in: toProof } }, data: { source: "PROOF", bankLineHash: null, statementId: null } });
    await tx.statementLine.deleteMany({ where: { statementId: { in: gone } } });
    if (openingOn) {
      await tx.entry.updateMany({
        where: { groupId, source: "OPENING_BALANCE" },
        data: { bookedOn: openingOn, direction: opening >= 0 ? "IN" : "OUT", amountEnc: c.enc("amount", String(Math.abs(opening))), statementId: earliest!.id },
      });
    } else await tx.entry.deleteMany({ where: { groupId, source: "OPENING_BALANCE" } });
  });
  await audit({ action: "statement.removed", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { lines: toDelete.length } });
}
