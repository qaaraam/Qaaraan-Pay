import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { formatPounds } from "@/lib/groups";
import { allowed, roleName, type Permission } from "@/lib/roles";
import { accountTotals, recentStaffActions } from "@/lib/staff";
import { groupTotals } from "@/lib/staff-groups";
import { feeTotals } from "@/lib/staff-money";
import { FeeChart } from "./fee-chart";
import { GroupRows } from "./group-rows";
import { Icon, type IconName } from "./icons";
import { actionText, Card, dayTime, Empty, PageHead, Pill, SearchBox, Stat } from "./parts";

export const metadata: Metadata = { title: "Staff home" };

/** Quick ways to what is not on the bar at the bottom. Only what the role may open is shown. */
const SHORTCUTS: { needs: Permission; href: string; icon: IconName; label: string }[] = [
  { needs: "groups.view", href: "/staff/groups?show=suspended", icon: "pause", label: "Suspended" },
  { needs: "accounts.list", href: "/staff/accounts?show=locked", icon: "lock", label: "Locked" },
  { needs: "staff.manage", href: "/staff/team", icon: "roles", label: "Roles" },
  { needs: "staff.manage", href: "/staff/team#new-role", icon: "plus", label: "New role" },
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

  return (
    <div className="grid gap-5">
      <PageHead title={`${roleName(viewer)} home`}>
        {groups && <SearchBox to="/staff/groups" label={may("groups.names") ? "Find a group or person" : "Find a group"} value="" />}
      </PageHead>
      {groups && !groups.billing && <p><Pill tone="plain">Payments are off</Pill></p>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {fees && <Stat href="/staff/money" icon="money" label="Paid to us this month" value={formatPounds(fees.thisMonth)} note={`All time ${formatPounds(fees.allPence)}`} />}
        {groups && <Stat href="/staff/groups?show=unpaid" icon="alert" label="Groups not paid" value={groups.unpaid} note={`${groups.owing} ${groups.owing === 1 ? "member is" : "members are"} late`} alert={groups.unpaid > 0} />}
        {groups && <Stat href="/staff/groups" icon="groups" label="Groups" value={groups.all} note={`${groups.suspended} suspended, ${groups.removed} removed`} />}
        {accounts && <Stat href="/staff/accounts" icon="accounts" label="Accounts" value={accounts.all} note={`${accounts.staff} staff, ${accounts.locked} locked`} />}
      </div>

      <nav aria-label="Shortcuts" className="grid auto-cols-fr grid-flow-col gap-3">
        {SHORTCUTS.filter((a) => may(a.needs)).map((a) => (
          <Link key={a.label} href={a.href} className="grid justify-items-center gap-1.5 rounded-2xl border border-line bg-white px-1 py-3 text-center text-sm font-semibold hover:bg-soft">
            <Icon name={a.icon} className="size-6 text-brand" />
            {a.label}
          </Link>
        ))}
      </nav>

      {groups && groups.toChase.length > 0 && (
        <Card title="Not paid" action={{ href: "/staff/groups?show=unpaid", label: "See all" }} flush>
          <GroupRows groups={groups.toChase} empty="" />
        </Card>
      )}

      <div className={fees && recent ? "grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]" : "grid gap-5"}>
        {fees && <Card title="Money each month" action={{ href: "/staff/money", label: "Money" }}><FeeChart months={fees.months} /></Card>}
        {recent && (
          <Card title="Latest actions" action={{ href: "/staff/audit", label: "Access log" }} flush>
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
    </div>
  );
}
