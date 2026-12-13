import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { listAudit } from "@/lib/staff";

export const metadata: Metadata = { title: "Access log" };

const time = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/London" });

export default async function AuditPage({ searchParams }: PageProps<"/staff/audit">) {
  const viewer = await requireStaff("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { rows, total, pages } = await listAudit(viewer, page);

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-bold">Access log ({total})</h1>
        <p className="text-mute">Every sign-in, security change and staff action. Entries can never be changed or deleted.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="border-b border-line text-mute">
            <tr>
              <th className="py-2 pe-4 font-semibold">When (UK)</th>
              <th className="py-2 pe-4 font-semibold">What</th>
              <th className="py-2 pe-4 font-semibold">Who</th>
              <th className="py-2 pe-4 font-semibold">About</th>
              <th className="py-2 font-semibold">Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line align-top">
                <td className="py-2 pe-4 whitespace-nowrap">{time(row.at)}</td>
                <td className="py-2 pe-4 font-semibold">{row.action}</td>
                <td className="py-2 pe-4 break-all">{row.actorEmail ?? (row.actorId ? "deleted account" : row.action.startsWith("system.") ? "system" : "unknown")}</td>
                <td className="py-2 pe-4 break-all">{row.targetEmail ?? ""}</td>
                <td className="py-2 text-sm text-mute">
                  {row.detail ? JSON.stringify(row.detail) : ""}
                  {row.ipAddress ? ` ${row.ipAddress}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="flex gap-2" aria-label="Pages">
          {page > 1 && (
            <a className="rounded-lg border border-line px-4 py-2" href={`/staff/audit?page=${page - 1}`}>
              Newer
            </a>
          )}
          <span className="px-2 py-2 text-mute">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <a className="rounded-lg border border-line px-4 py-2" href={`/staff/audit?page=${page + 1}`}>
              Older
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
