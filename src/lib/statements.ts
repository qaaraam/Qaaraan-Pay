import "server-only";
import { db } from "@/lib/db";
import type { LoadedGroup } from "@/lib/groups";
import type { groupMoney } from "@/lib/money";

type Entry = Awaited<ReturnType<typeof groupMoney>>["entries"][number];

/**
 * Each bank statement on its own: its dates, its payments, and its start and end balance. Newest first.
 * `entries` are the group's lines from groupMoney. When the same period was added again, only the latest shows.
 */
export async function bankStatements({ group, cipher }: LoadedGroup, entries: Entry[]) {
  const rows = await db.statement.findMany({
    where: { groupId: group.id, firstDate: { not: null }, lastDate: { not: null } },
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
