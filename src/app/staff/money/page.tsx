import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { formatPounds } from "@/lib/groups";
import { groupTotals, listGroups } from "@/lib/staff-groups";
import { feeTotals, listFees } from "@/lib/staff-money";
import { FeeChart } from "../fee-chart";
import { GroupRows } from "../group-rows";
import { Card, dayTime, Empty, PageHead, Pager, Stat, Tabs } from "../parts";

export const metadata: Metadata = { title: "Money" };

export default async function StaffMoneyPage({ searchParams }: PageProps<"/staff/money">) {
  const viewer = await requireStaff("money.view");
  const params = await searchParams;
  const unpaid = params.show === "unpaid";
  const page = Math.max(1, Number(params.page) || 1);
  const [fees, totals, list] = await Promise.all([feeTotals(viewer), groupTotals(viewer), unpaid ? listGroups(viewer, "", "unpaid", page) : listFees(viewer, page)]);

  return (
    <div className="grid gap-5">
      <PageHead title="Money" text="What groups and members pay Qaaraan Pay: £10 to open a group and £1 a month for each member. A group's own savings are not here." />
      {!totals.billing && <PaymentsOff />}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon="money" label="This month" value={formatPounds(fees.thisMonth)} note={`Last month ${formatPounds(fees.lastMonth)}`} />
        <Stat icon="money" label="All time" value={formatPounds(fees.allPence)} note={`${fees.payments} ${fees.payments === 1 ? "payment" : "payments"}, before refunds`} />
        <Stat icon="accounts" label="Members paying" value={totals.paying} note={`${formatPounds(totals.monthlyPence)} a month`} />
        <Stat icon="alert" label="Late now" value={formatPounds(totals.latePence)} note={`${totals.unpaid} ${totals.unpaid === 1 ? "group" : "groups"} to chase`} alert={totals.unpaid > 0} href="/staff/money?show=unpaid" />
      </div>
      <Card title="Paid to Qaaraan Pay each month"><FeeChart months={fees.months} /></Card>

      <Tabs items={[{ href: "/staff/money", label: "Payments", on: !unpaid }, { href: "/staff/money?show=unpaid", label: `Not paid (${totals.unpaid})`, on: unpaid }]} />
      <Card flush>
        {"counts" in list ? (
          <GroupRows groups={list.rows} empty="Everyone has paid." />
        ) : list.rows.length ? (
          <ul className="divide-y divide-line">
            {list.rows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{p.kind === "GROUP" ? "£10 to open a group" : "£1 a month"}</span>
                  <span className="block text-sm text-mute">
                    {p.groupId ? <Link href={`/staff/groups/${p.groupId}`} className="underline">Group {p.group}</Link> : `Group ${p.group} (deleted)`}
                    {p.member && ` · member ${p.member}`} · {dayTime(p.paidAt)}
                  </span>
                </span>
                <span className="text-lg font-bold tabular-nums">{formatPounds(p.pence)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No payments yet.</Empty>
        )}
      </Card>
      <Pager page={page} pages={list.pages} href={(p) => `/staff/money?${new URLSearchParams({ ...(unpaid ? { show: "unpaid" } : {}), page: String(p) })}`} />
    </div>
  );
}

const PaymentsOff = () => (
  <p className="rounded-2xl border border-line bg-white p-4">Payments are off, so nobody is charged and nobody owes anything yet. These numbers start to move when Stripe is switched on.</p>
);
