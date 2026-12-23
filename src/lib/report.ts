import "server-only";
import type { LoadedGroup } from "@/lib/groups";
import { groupMoney } from "@/lib/money";
import { spendingKind, type SpendingKind } from "@/lib/spending";
import { bankStatements } from "@/lib/statements";

type Entry = Omit<Awaited<ReturnType<typeof groupMoney>>["entries"][number], "balanceAfter">;
export type Spend = { date: Date; description: string; amount: number };
export type Report = {
  /** "2025-05" for a calendar month, or the id of a bank statement. */
  period: string;
  kind: "month" | "statement";
  from: Date;
  to: Date;
  opening: number | null;
  closing: number | null;
  totalIn: number;
  countIn: number;
  totalOut: number;
  countOut: number;
  spending: { kind: SpendingKind; total: number; lines: Spend[] }[];
  /** True when the payments and the bank's balance do not agree. The report says so. */
  differs: boolean;
};

const monthOf = (d: Date) => d.toISOString().slice(0, 7);
const signed = (e: Entry) => (e.direction === "IN" ? e.amount : -e.amount);

/** Totals and spending. Who paid in is deliberately left out: a report can be passed on outside the group. */
function sums(lines: Entry[]) {
  const real = lines.filter((e) => e.source !== "OPENING_BALANCE" && e.amount > 0);
  const paidIn = real.filter((e) => e.direction === "IN");
  const paidOut = real.filter((e) => e.direction === "OUT").reverse(); // oldest first
  const add = (list: { amount: number }[]) => list.reduce((sum, e) => sum + e.amount, 0);
  const groups = new Map<SpendingKind, Spend[]>();
  for (const { date, description, amount } of paidOut) {
    const kind = spendingKind(description);
    groups.set(kind, [...(groups.get(kind) ?? []), { date, description, amount }]);
  }
  return {
    totalIn: add(paidIn),
    countIn: paidIn.length,
    totalOut: add(paidOut),
    countOut: paidOut.length,
    // Largest first, with "other" always last.
    spending: [...groups]
      .map(([kind, spent]) => ({ kind, total: add(spent), lines: spent }))
      .sort((a, b) => Number(a.kind === "other") - Number(b.kind === "other") || b.total - a.total),
  };
}

/** Every report the group can open, newest first: one for each bank statement and one for each calendar month. */
export async function reports(loaded: LoadedGroup): Promise<{ statements: Report[]; months: Report[] }> {
  const money = await groupMoney(loaded);
  const statements = (await bankStatements(loaded, money.entries)).map(
    (s): Report => ({
      period: s.id,
      kind: "statement",
      from: s.from,
      to: s.to,
      opening: s.opening,
      closing: s.closing,
      differs: s.differs,
      ...sums(s.entries),
    }),
  );

  const keys = [...new Set(money.entries.filter((e) => e.source !== "OPENING_BALANCE" && e.amount > 0).map((e) => monthOf(e.date)))];
  const months = keys.map((key): Report => {
    const [year, month] = key.split("-").map(Number) as [number, number];
    const lines = money.entries.filter((e) => monthOf(e.date) === key);
    const before = money.entries
      .filter((e) => monthOf(e.date) < key || (monthOf(e.date) === key && e.source === "OPENING_BALANCE"))
      .reduce((sum, e) => sum + signed(e), 0);
    const total = sums(lines);
    return {
      period: key,
      kind: "month",
      from: new Date(Date.UTC(year, month - 1, 1)),
      to: new Date(Date.UTC(year, month, 0)),
      opening: before,
      closing: before + total.totalIn - total.totalOut,
      differs: !!money.bank?.differs,
      ...total,
    };
  });
  return { statements, months };
}

export async function findReport(loaded: LoadedGroup, period: string) {
  const all = await reports(loaded);
  return [...all.statements, ...all.months].find((r) => r.period === period) ?? null;
}
