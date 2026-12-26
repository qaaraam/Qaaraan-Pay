import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { listAudit } from "@/lib/staff";
import { actionText, Card, dayTime, PageHead, Pager } from "../parts";

export const metadata: Metadata = { title: "Access log" };

const detailText = (detail: unknown) =>
  detail && typeof detail === "object" ? Object.entries(detail).map(([k, v]) => `${k}: ${v === true ? "yes" : v === false ? "no" : v}`).join(" · ") : "";

const cols = "lg:grid lg:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.6fr)] lg:gap-4";

export default async function AuditPage({ searchParams }: PageProps<"/staff/audit">) {
  const viewer = await requireStaff("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { rows, total, pages } = await listAudit(viewer, page);

  return (
    <div className="grid gap-5">
      <PageHead title="Access log" text={`${total} entries. Every sign-in, security change and staff action. They can never be changed or deleted.`} />
      <Card flush>
        <div aria-hidden className={`hidden border-b border-line px-5 py-3 text-sm font-semibold text-mute ${cols}`}>
          <span>When (UK)</span><span>What</span><span>Who</span><span>Detail</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id} className={`grid gap-0.5 px-4 py-3 sm:px-5 ${cols}`}>
              <span className="text-mute max-lg:order-last max-lg:text-sm">{dayTime(row.at)}</span>
              <span className="font-semibold">{actionText(row.action)}</span>
              <span className="break-all">{row.actorEmail ?? (row.actorId ? "deleted account" : row.action.startsWith("system.") ? "system" : "unknown")}</span>
              <span className="text-sm break-words text-mute">
                {[row.targetEmail && row.targetEmail !== row.actorEmail ? `about ${row.targetEmail}` : "", detailText(row.detail), row.ipAddress ?? ""].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Pager page={page} pages={pages} href={(p) => `/staff/audit?page=${p}`} />
    </div>
  );
}
