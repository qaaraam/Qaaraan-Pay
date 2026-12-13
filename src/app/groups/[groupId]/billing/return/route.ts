import { NextResponse } from "next/server";
import { confirmReturn } from "@/lib/billing";
import { getViewer } from "@/lib/dal";

// Stripe sends the person back here after paying. The payment is checked with Stripe before it counts.
export async function GET(req: Request, ctx: RouteContext<"/groups/[groupId]/billing/return">) {
  const { groupId } = await ctx.params;
  const url = new URL(req.url);
  const viewer = await getViewer();
  if (!viewer) return NextResponse.redirect(new URL(`/sign-in`, url));
  const ok = await confirmReturn(viewer, groupId, url.searchParams.get("session_id") ?? "").catch(() => false);
  return NextResponse.redirect(new URL(`/groups/${groupId}?paid=${ok ? "1" : "0"}`, url));
}
