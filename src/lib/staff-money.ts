import "server-only";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { groupCode } from "@/lib/groups";
import { memberReference } from "@/lib/money";
import { allowed } from "@/lib/roles";
import { StaffError } from "@/lib/staff";

/** What Qaaraan Pay itself was paid (the £10 and the £1 a month), from fee_payment. Never a group's savings. */

const londonMonth = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Europe/London" });
const monthKey = (d: Date) => londonMonth.format(d).slice(0, 7);

export type FeeMonth = { key: string; label: string; year: string; groupPence: number; monthlyPence: number };

/** The last `count` months, oldest first, with empty months as zero. */
export function feeMonths(sums: { paidAt: Date; kind: "GROUP" | "MONTHLY"; pence: number }[], now: Date, count: number): FeeMonth[] {
  const [year, month] = monthKey(now).split("-").map(Number) as [number, number];
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 15));
    return { key: monthKey(d), label: d.toLocaleDateString("en-GB", { month: "short" }), year: String(d.getUTCFullYear()), groupPence: 0, monthlyPence: 0 };
  });
  const byKey = new Map(months.map((m) => [m.key, m]));
  for (const p of sums) {
    const m = byKey.get(monthKey(p.paidAt));
    if (m) m[p.kind === "GROUP" ? "groupPence" : "monthlyPence"] += p.pence;
  }
  return months;
}

export async function feeTotals(viewer: Viewer, now = new Date()) {
  if (!allowed(viewer, "money.view")) throw new StaffError("Not allowed.");
  const from = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1));
  const [all, recent] = await Promise.all([
    db.feePayment.aggregate({ _sum: { pence: true }, _count: true }),
    db.feePayment.findMany({ where: { paidAt: { gte: from } }, select: { paidAt: true, kind: true, pence: true } }),
  ]);
  const months = feeMonths(recent, now, 12);
  const total = (m: FeeMonth) => m.groupPence + m.monthlyPence;
  return { allPence: all._sum.pence ?? 0, payments: all._count, months, thisMonth: total(months.at(-1)!), lastMonth: total(months.at(-2)!) };
}

export async function listFees(viewer: Viewer, page: number) {
  if (!allowed(viewer, "money.view")) throw new StaffError("Not allowed.");
  const take = 25;
  const [rows, total] = await Promise.all([
    db.feePayment.findMany({ orderBy: [{ paidAt: "desc" }, { id: "asc" }], take, skip: (page - 1) * take }),
    db.feePayment.count(),
  ]);
  const there = new Set((await db.group.findMany({ where: { id: { in: rows.map((r) => r.groupId) } }, select: { id: true } })).map((g) => g.id));
  return {
    rows: rows.map((r) => ({
      id: r.id,
      paidAt: r.paidAt,
      kind: r.kind,
      pence: r.pence,
      group: groupCode(r.groupId),
      groupId: there.has(r.groupId) ? r.groupId : null,
      member: r.membershipId ? memberReference(r.membershipId) : null,
    })),
    pages: Math.max(1, Math.ceil(total / take)),
  };
}
