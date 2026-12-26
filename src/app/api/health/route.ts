import { legalDetailsReady } from "@/lib/legal";
import { groupKeySource, masterKeyIsSet } from "@/lib/crypto";
import { db } from "@/lib/db";
import { searchOnBySettings } from "@/lib/seo";

// A yes/no check of the server's setup. It never shows a value, only whether each setting is present.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const dbUrl = process.env.DATABASE_URL ?? "";
  const authUrl = process.env.BETTER_AUTH_URL ?? "";
  let database = "ok";
  let tables = "ok";
  let databaseMs: number | null = null;
  try {
    await db.$queryRaw`SELECT 1`;
    // Timed on a second query, after the connection is already open.
    const started = performance.now();
    await db.$queryRaw`SELECT 1`;
    databaseMs = Math.round(performance.now() - started);
    try {
      await db.user.count();
    } catch (error) {
      tables = errorCode(error);
    }
  } catch (error) {
    database = errorCode(error);
    tables = "unknown";
  }
  return Response.json(
    {
      groupMasterKeySet: masterKeyIsSet(),
      newGroupsLockedWith: groupKeySource(),
      groupMasterKey: !process.env.QP_MASTER_KEY
        ? "missing"
        : masterKeyIsSet()
          ? "ok"
          : `wrong length: ${Buffer.from(process.env.QP_MASTER_KEY.trim(), "base64").length} bytes, needs 32`,
      secretKeySet: (process.env.BETTER_AUTH_SECRET ?? "").length >= 32,
      authUrlSet: !!authUrl,
      authUrlMatchesThisSite: !!authUrl && new URL(request.url).origin === safeOrigin(authUrl),
      databaseUrlSet: !!dbUrl,
      databaseUrlKind: dbUrl.split("://")[0] || "none",
      otherDatabaseSettings: ["POSTGRES_URL", "PRISMA_DATABASE_URL", "DATABASE_URL_UNPOOLED"].filter((k) => !!process.env[k]),
      database,
      databaseMs,
      serverRegion: process.env.VERCEL_REGION ?? "local",
      tables,
      emailServiceSet: !!process.env.RESEND_API_KEY,
      emailFromSet: !!process.env.EMAIL_FROM,
      pushKeysSet: !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY,
      dailyJobSecretSet: !!process.env.CRON_SECRET,
      legalDetailsReady: legalDetailsReady(),
      emailOffTestMode: process.env.QP_SKIP_EMAIL_VERIFICATION === "1",
      searchEnginesAllowed: searchOnBySettings(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

function safeOrigin(url: string) {
  try {
    return new URL(url).origin;
  } catch {
    return "invalid";
  }
}

/** A short code only, never the message: messages can contain host names. */
function errorCode(error: unknown) {
  const e = error as { code?: string; cause?: { code?: string }; name?: string };
  return `error ${e?.code ?? e?.cause?.code ?? e?.name ?? "unknown"}`;
}
