import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { allowed, ROLE_LABEL } from "@/lib/roles";
import { canLock, listAccounts } from "@/lib/staff";
import { billingStatus } from "@/lib/staff-billing";
import { Card, day, Empty, PageHead, Pager, Pill, SearchBox, Tabs } from "../parts";
import { LockForm } from "../staff-forms";

export const metadata: Metadata = { title: "Accounts" };

export default async function StaffAccountsPage({ searchParams }: PageProps<"/staff/accounts">) {
  const viewer = await requireStaff("accounts.list");
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const locked = params.show === "locked";
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pages } = await listAccounts(viewer, search, page, locked);
  const billing = await billingStatus(viewer, rows.map((r) => r.id));
  const link = (p: number) => `/staff/accounts?${new URLSearchParams({ q: search, page: String(p), ...(locked ? { show: "locked" } : {}) })}`;

  return (
    <div className="grid gap-5">
      <PageHead title="Accounts" text={`${total} ${total === 1 ? "account" : "accounts"}`}>
        <SearchBox label="Search by email" value={search} keep={locked ? { show: "locked" } : {}} />
      </PageHead>
      <Tabs items={[{ href: "/staff/accounts", label: "All", on: !locked }, { href: "/staff/accounts?show=locked", label: "Locked", on: locked }]} />

      <Card flush>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 px-4 py-4 sm:px-5 md:items-center md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
              <p className="font-semibold break-all">{row.email}</p>
              <p className="text-sm text-mute">
                Joined {day(row.createdAt)} · email {row.emailVerified ? "confirmed" : "not confirmed"} · two-step {row.twoFactorEnabled ? "on" : "off"}
              </p>
              <p className="text-sm text-mute">Payments: {billing.get(row.id)}</p>
              {row.platformRole !== "USER" && <p className="mt-2"><Pill tone="plain">{row.staffRole?.name ?? ROLE_LABEL[row.platformRole]}</Pill></p>}
              {row.lockedAt && (
                <p className="mt-1 text-sm font-semibold text-bad">
                  Locked {day(row.lockedAt)}
                  {row.lockedReason ? `: ${row.lockedReason}` : ""}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-2">
              {canLock(viewer, row) && <LockForm userId={row.id} locked={!!row.lockedAt} />}
              {allowed(viewer, "staff.manage") && row.platformRole === "USER" && !row.lockedAt && (
                <Link href={`/staff/team?email=${encodeURIComponent(row.email)}`} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 font-semibold hover:bg-soft">
                  Give a role
                </Link>
              )}
            </div>
          </li>
        ))}
        {!rows.length && <li><Empty>No accounts found.</Empty></li>}
      </ul>
      </Card>
      <Pager page={page} pages={pages} href={link} />
    </div>
  );
}
