import { timingSafeEqual } from "node:crypto";
import { forgetExpiredInvites } from "@/lib/groups";
import { runDailyEmails } from "@/lib/notices";

// Vercel calls this once a day (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
// Anyone else is refused.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response("Not allowed.", { status: 401 });
  }
  await forgetExpiredInvites();
  return Response.json(await runDailyEmails());
}
