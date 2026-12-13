import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { ROLE_LABEL } from "@/lib/roles";
import { canChangeRole, canLock, listAccounts } from "@/lib/staff";
import { billingStatus } from "@/lib/staff-billing";
import { LockForm, RoleForm } from "./staff-forms";

export const metadata: Metadata = { title: "Accounts" };

const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function StaffAccountsPage({ searchParams }: PageProps<"/staff">) {
  const viewer = await requireStaff("accounts.list");
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pages } = await listAccounts(viewer, search, page);
  const billing = await billingStatus(viewer, rows.map((r) => r.id));

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">Accounts ({total})</h1>
        <form className="flex gap-2" role="search">
          <label className="sr-only" htmlFor="q">
            Search by email
          </label>
          <input id="q" name="q" defaultValue={search} placeholder="Search by email" className="min-h-11 rounded-lg border border-mute/50 px-3 text-[16px]" />
          <button className="min-h-11 rounded-lg border border-line px-4 font-semibold hover:bg-soft">Search</button>
        </form>
      </div>

      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 rounded-xl border border-line p-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
              <p className="font-semibold break-all">{row.email}</p>
              <p className="text-sm text-mute">
                {ROLE_LABEL[row.platformRole]} · joined {date(row.createdAt)} · email {row.emailVerified ? "confirmed" : "not confirmed"} · two-step{" "}
                {row.twoFactorEnabled ? "on" : "off"}
              </p>
              <p className="text-sm text-mute">Payments: {billing.get(row.id)}</p>
              {row.lockedAt && (
                <p className="mt-1 text-sm font-semibold text-bad">
                  Locked {date(row.lockedAt)}
                  {row.lockedReason ? `: ${row.lockedReason}` : ""}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-2">
              {canLock(viewer, row) && <LockForm userId={row.id} locked={!!row.lockedAt} />}
              {canChangeRole(viewer, row) && <RoleForm userId={row.id} role={row.platformRole} />}
            </div>
          </li>
        ))}
        {!rows.length && <li className="text-mute">No accounts found.</li>}
      </ul>

      {pages > 1 && (
        <nav className="flex gap-2" aria-label="Pages">
          {page > 1 && (
            <a className="rounded-lg border border-line px-4 py-2" href={`/staff?q=${encodeURIComponent(search)}&page=${page - 1}`}>
              Previous
            </a>
          )}
          <span className="px-2 py-2 text-mute">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <a className="rounded-lg border border-line px-4 py-2" href={`/staff?q=${encodeURIComponent(search)}&page=${page + 1}`}>
              Next
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
