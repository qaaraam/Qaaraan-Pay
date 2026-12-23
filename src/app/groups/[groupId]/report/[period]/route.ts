import { getViewer } from "@/lib/dal";
import { loadGroup } from "@/lib/groups";
import { findReport } from "@/lib/report";
import { reportPdf } from "@/lib/report-pdf";
import { getT } from "@/i18n/server";

// The report as a PDF, for active members only. Made when asked for, never stored or cached.
export async function GET(_req: Request, ctx: RouteContext<"/groups/[groupId]/report/[period]">) {
  const viewer = await getViewer();
  if (!viewer) return new Response("Sign in first.", { status: 401 });
  const { groupId, period } = await ctx.params;
  const loaded = await loadGroup(viewer, groupId);
  const report = loaded && (await findReport(loaded, period));
  if (!report) return new Response("Not found.", { status: 404 });
  const bytes = await reportPdf(report, loaded.group.name, await getT());
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="report-${report.to.toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
