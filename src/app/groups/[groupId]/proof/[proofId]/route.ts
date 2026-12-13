import { getViewer } from "@/lib/dal";
import { openProofFile } from "@/lib/money";

// The proof file, only for the member who sent it and the odayga. Never cached.
export async function GET(_req: Request, ctx: RouteContext<"/groups/[groupId]/proof/[proofId]">) {
  const viewer = await getViewer();
  if (!viewer) return new Response("Sign in first.", { status: 401 });
  const { groupId, proofId } = await ctx.params;
  const file = await openProofFile(viewer, groupId, proofId);
  if (!file) return new Response("Not found.", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="proof.${file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
