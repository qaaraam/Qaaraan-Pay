import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { allowed, ROLE_LABEL } from "@/lib/roles";
import { canDelete, canLock, listAccounts } from "@/lib/staff";
import { billingStatus } from "@/lib/staff-billing";
import { Card, day, Empty, PageHead, Pager, Pill, SearchBox, Tabs } from "../parts";
import { DeleteAccountForm, LockForm } from "../staff-forms";

export const metadata: Metadata = { title: "Accounts" };

export default async function StaffAccountsPage({ searchParams }: PageProps<"/staff/accounts">) {
  const viewer = await requireStaff("accounts.list");
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, filter, filters, total, pages } = await listAccounts(viewer, search, page, typeof params.show === "string" ? params.show : "all");
  const billing = await billingStatus(viewer, rows.map((r) => r.id));
  const link = (show: string, p = 1) => `/staff/accounts?${new URLSearchParams({ show, ...(search ? { q: search } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="grid gap-5">
      <PageHead title="Accounts" text={search ? `${total} found for "${search}"` : undefined}>
        <SearchBox label="Search by email" value={search} keep={{ show: filter }} />
      </PageHead>
      <Tabs items={filters.map((f) => ({ href: link(f.id), label: `${f.label} (${f.count})`, on: f.id === filter }))} />

      <Card flush>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 px-4 py-4 sm:px-5 md:items-center md:grid-cols-[minmax(0,1fr)_minmax(0,auto)]">
            <div>
              <p className="font-semibold break-all">{row.email}</p>
              <p className="my-1.5 flex flex-wrap gap-1.5 empty:hidden">
                {row.platformRole !== "USER" && <Pill tone="good">{row.staffRole?.name ?? ROLE_LABEL[row.platformRole]}</Pill>}
                {row.head && <Pill tone="plain">Group head</Pill>}
                {row.member && <Pill tone="plain">Member</Pill>}
              </p>
              <p className="text-sm text-mute">
                Joined {day(row.createdAt)} · email {row.emailVerified ? "confirmed" : "not confirmed"} · two-step {row.twoFactorEnabled ? "on" : "off"}
              </p>
              <p className="text-sm text-mute">Payments: {billing.get(row.id)}</p>
              {row.lockedAt && (
                <p className="mt-1 text-sm font-semibold text-bad">
                  Locked {day(row.lockedAt)}
                  {row.lockedReason ? `: ${row.lockedReason}` : ""}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-2">
              {allowed(viewer, "staff.manage") && row.platformRole === "USER" && !row.lockedAt && (
                <Link href={`/staff/team?email=${encodeURIComponent(row.email)}`} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 font-semibold hover:bg-soft">
                  Give role
                </Link>
              )}
              {canLock(viewer, row) && <LockForm userId={row.id} locked={!!row.lockedAt} />}
              {canDelete(viewer, row) && <DeleteAccountForm userId={row.id} who={row.email} />}
            </div>
          </li>
        ))}
        {!rows.length && <li><Empty>No accounts found.</Empty></li>}
      </ul>
      </Card>
      <Pager page={page} pages={pages} href={(p) => link(filter, p)} />
    </div>
  );
}
