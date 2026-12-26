import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { formatPounds } from "@/lib/groups";
import { allowed, PERMISSION_TEXT, PERMISSIONS, roleName, type Permission } from "@/lib/roles";
import { accountTotals, recentStaffActions } from "@/lib/staff";
import { groupTotals } from "@/lib/staff-groups";
import { feeTotals } from "@/lib/staff-money";
import { FeeChart } from "./fee-chart";
import { GroupRows } from "./group-rows";
import { Icon, type IconName } from "./icons";
import { actionText, Card, dayTime, Empty, PageHead, Stat } from "./parts";

export const metadata: Metadata = { title: "Staff home" };

const ACTIONS: { needs: Permission; href: string; icon: IconName; label: string; text: string }[] = [
  { needs: "groups.view", href: "/staff/groups?show=unpaid", icon: "alert", label: "See who has not paid", text: "Groups with a late £10 or £1" },
  { needs: "groups.suspend", href: "/staff/groups", icon: "pause", label: "Suspend a group or member", text: "Choose the group first" },
  { needs: "groups.remove", href: "/staff/groups", icon: "close", label: "Remove a group or member", text: "Records are kept" },
  { needs: "groups.suspend", href: "/staff/groups?show=suspended", icon: "groups", label: "Switch a group back on", text: "Open the suspended ones" },
  { needs: "money.view", href: "/staff/money", icon: "money", label: "See the money", text: "Every £10 and £1 paid" },
  { needs: "staff.manage", href: "/staff/team", icon: "roles", label: "Give someone a role", text: "Admin, support or your own" },
  { needs: "staff.manage", href: "/staff/team#new-role", icon: "plus", label: "Make a new role", text: "Tick what it can do" },
  { needs: "accounts.list", href: "/staff/accounts", icon: "accounts", label: "Find an account", text: "Search by email" },
  { needs: "accounts.lock", href: "/staff/accounts", icon: "lock", label: "Lock or unlock someone", text: "Stops them signing in" },
  { needs: "audit.view", href: "/staff/audit", icon: "log", label: "Check the access log", text: "Who did what, and when" },
];

export default async function StaffHome() {
  const viewer = await requireStaff("staff.area");
  const may = (p: Permission) => allowed(viewer, p);
  const [groups, fees, accounts, recent] = await Promise.all([
    may("groups.view") ? groupTotals(viewer) : null,
    may("money.view") ? feeTotals(viewer) : null,
    may("accounts.list") ? accountTotals(viewer) : null,
    may("audit.view") ? recentStaffActions(viewer) : null,
  ]);
  const listed = PERMISSIONS.filter((p) => p !== "staff.area");

  return (
    <div className="grid gap-5">
      <PageHead title={`${roleName(viewer)} home`} text="Everything you can do in Qaaraan Pay with your role." />
      {groups && !groups.billing && <p className="rounded-2xl border border-line bg-white p-4">Payments are off, so nobody is charged and nobody owes anything yet.</p>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {fees && <Stat href="/staff/money" icon="money" label="Paid to us this month" value={formatPounds(fees.thisMonth)} note={`All time ${formatPounds(fees.allPence)}`} />}
        {groups && <Stat href="/staff/groups?show=unpaid" icon="alert" label="Groups not paid" value={groups.unpaid} note={`${groups.owing} ${groups.owing === 1 ? "member is" : "members are"} late`} alert={groups.unpaid > 0} />}
        {groups && <Stat href="/staff/groups" icon="groups" label="Groups" value={groups.all} note={`${groups.suspended} suspended, ${groups.removed} removed`} />}
        {accounts && <Stat href="/staff/accounts" icon="accounts" label="Accounts" value={accounts.all} note={`${accounts.staff} staff, ${accounts.locked} locked`} />}
      </div>

      <Card title="What do you want to do?">
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {ACTIONS.filter((a) => may(a.needs)).map((a) => (
            <li key={a.label}>
              <Link href={a.href} className="flex h-full min-h-16 items-center gap-3 rounded-xl border border-line p-3 hover:border-brand hover:bg-soft">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft text-brand"><Icon name={a.icon} /></span>
                <span className="min-w-0">
                  <span className="block leading-tight font-bold">{a.label}</span>
                  <span className="block text-sm text-mute">{a.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {groups && (
        <Card title="Needs a look" action={{ href: "/staff/groups?show=unpaid", label: "See all" }} flush>
          <GroupRows groups={groups.toChase} empty="Nothing now. No group is late with a payment." />
        </Card>
      )}

      <div className={fees && recent ? "grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]" : "grid gap-5"}>
        {fees && <Card title="Paid to Qaaraan Pay each month" action={{ href: "/staff/money", label: "Money" }}><FeeChart months={fees.months} /></Card>}
        {recent && (
          <Card title="Latest staff actions" action={{ href: "/staff/audit", label: "Access log" }} flush>
            {recent.length ? (
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li key={r.id} className="px-4 py-3 sm:px-5">
                    <span className="block font-semibold">{actionText(r.action)}</span>
                    <span className="block text-sm break-all text-mute">{r.actorEmail} · {dayTime(r.at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No staff actions yet.</Empty>
            )}
          </Card>
        )}
      </div>

      <Card title={`What the ${roleName(viewer)} role can do`}>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[...listed.filter(may), ...listed.filter((p) => !may(p))].map((p) => (
            <li key={p} className={`flex gap-2 ${may(p) ? "" : "text-mute"}`}>
              <span aria-hidden className={may(p) ? "font-bold text-good" : ""}>{may(p) ? "✓" : "✕"}</span>
              <span>{!may(p) && <span className="sr-only">Cannot: </span>}{PERMISSION_TEXT[p].label}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
