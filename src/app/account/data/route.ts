import { getViewer } from "@/lib/dal";
import { exportMyData } from "@/lib/data-rights";

// "Download my data": a JSON file with everything the app holds about the signed-in person.
export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return new Response("Please sign in.", { status: 401 });
  const data = await exportMyData(viewer);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="qaaraan-pay-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
