import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { allowed, PERMISSION_TEXT, PERMISSIONS, ROLE_LABEL, type RoleHolder } from "@/lib/roles";
import { canChangeRole, staffTeam } from "@/lib/staff";
import { Card, PageHead } from "../parts";
import { CustomRoleForm, DeleteRole, GiveRoleForm, RoleForm } from "../staff-forms";

export const metadata: Metadata = { title: "Staff and roles" };

export default async function TeamPage({ searchParams }: PageProps<"/staff/team">) {
  const viewer = await requireStaff("staff.manage");
  const { email } = await searchParams;
  const { people, roles } = await staffTeam(viewer);
  const custom = roles.map((r) => ({ id: r.id, name: r.name }));
  const columns: { name: string; holder: RoleHolder }[] = [
    { name: ROLE_LABEL.SUPER_ADMIN, holder: { role: "SUPER_ADMIN" } },
    { name: ROLE_LABEL.ADMIN, holder: { role: "ADMIN" } },
    { name: ROLE_LABEL.SUPPORT, holder: { role: "SUPPORT" } },
    ...roles.map((r) => ({ name: r.name, holder: { role: "CUSTOM" as const, customRole: r } })),
  ];

  return (
    <div className="grid gap-5">
      <PageHead title="Staff and roles" text="Who works on Qaaraan Pay, and what each of them can do." />

      <Card title="Give someone a role">
        <p className="text-mute">They need a Qaaraan Pay account first. After you give the role, they sign in again and their own dashboard opens.</p>
        <GiveRoleForm roles={custom} email={typeof email === "string" ? email : ""} />
      </Card>

      <Card title={`Staff now (${people.length})`}>
        <ul className="divide-y divide-line border-y border-line">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="me-auto min-w-0">
                <span className="block font-semibold break-all">{p.email}</span>
                <span className="block text-sm text-mute">
                  {p.staffRole?.name ?? ROLE_LABEL[p.platformRole]} · two-step login {p.twoFactorEnabled ? "on" : "off"}
                  {p.lockedAt ? " · locked" : ""}
                </span>
              </span>
              {canChangeRole(viewer, p) ? (
                <RoleForm userId={p.id} role={p.staffRoleId ? `custom:${p.staffRoleId}` : p.platformRole} roles={custom} />
              ) : (
                <span className="text-sm text-mute">{p.id === viewer.id ? "You" : "Cannot be changed here"}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="text-sm text-mute">A super admin can do everything, so that role is never given on the website. It is given with a command on the computer.</p>
      </Card>

      <Card title="What each role can do">
        <div className="relative overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line align-bottom">
                <th className="py-2 pe-3 font-semibold text-mute">Can they…</th>
                {columns.map((c) => <th key={c.name} className="px-2 py-2 text-center font-bold">{c.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.filter((p) => p !== "staff.area").map((p) => (
                <tr key={p} className="border-b border-line">
                  <th scope="row" className="py-3 pe-3 font-semibold">{PERMISSION_TEXT[p].label}</th>
                  {columns.map((c) => (
                    <td key={c.name} className="px-2 text-center">
                      {allowed(c.holder, p) ? <span className="font-bold text-good">✓<span className="sr-only">Yes</span></span> : <span className="text-mute">–<span className="sr-only">No</span></span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div id="new-role" className="scroll-mt-20">
      <Card title="Make your own role">
        <p className="text-mute">Give it a name and tick what it can do. Then choose it above in &quot;Give someone a role&quot;.</p>
        <CustomRoleForm />
      </Card>
      </div>

      {roles.map((r) => (
        <Card key={r.id} title={r.name}>
          <p className="text-mute">{r._count.users} {r._count.users === 1 ? "person has" : "people have"} this role. A change works for them at once.</p>
          <details>
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline">Change this role</summary>
            <div className="mt-3 grid gap-4">
              <CustomRoleForm role={{ id: r.id, name: r.name, permissions: r.permissions }} />
              {r._count.users === 0 && <DeleteRole roleId={r.id} />}
            </div>
          </details>
        </Card>
      ))}
    </div>
  );
}
