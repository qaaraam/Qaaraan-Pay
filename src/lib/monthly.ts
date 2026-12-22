/** One calendar month of the group's money, in pence. `start` and `end` are the balance. */
export type Month = { key: string; in: number; out: number; start: number; end: number };

type Line = { date: Date; direction: "IN" | "OUT"; amount: number; source: string };

/**
 * The last `count` months, oldest first. The opening balance moves the balance but is not
 * "money in": the group did not receive it that month.
 */
export function monthly(entries: Line[], now: Date, count = 6): Month[] {
  const months: Month[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const key = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7);
    months.push({ key, in: 0, out: 0, start: 0, end: 0 });
  }
  let before = 0; // balance before the first month shown
  const net = new Map<string, number>();
  for (const e of entries) {
    const key = e.date.toISOString().slice(0, 7);
    const signed = e.direction === "IN" ? e.amount : -e.amount;
    if (key < months[0]!.key) {
      before += signed;
      continue;
    }
    net.set(key, (net.get(key) ?? 0) + signed);
    const month = months.find((m) => m.key === key);
    if (!month || e.source === "OPENING_BALANCE") continue;
    if (e.direction === "IN") month.in += e.amount;
    else month.out += e.amount;
  }
  let balance = before;
  for (const m of months) {
    m.start = balance;
    balance += net.get(m.key) ?? 0;
    m.end = balance;
  }
  return months;
}
