/**
 * Makes an existing, email-confirmed account the super admin.
 * Run on the server only, never from the website:
 *
 *   npm run make-super-admin -- you@example.com
 *
 * The person must have created their account and confirmed their email first
 * (not needed while test mode QP_SKIP_EMAIL_VERIFICATION=1 is on).
 * For the live site, set DATABASE_URL in the terminal first; it wins over .env.
 * They must switch on two-step login before the staff screens open.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error("Give the account's email: npm run make-super-admin -- you@example.com");

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const user = await db.user.findUnique({ where: { email }, select: { id: true, emailVerified: true, platformRole: true } });
    if (!user) throw new Error("No account with that email. Create the account in the app first.");
    // In test mode (QP_SKIP_EMAIL_VERIFICATION=1) the site sends no emails, so no account is ever confirmed.
    const testMode = process.env.QP_SKIP_EMAIL_VERIFICATION === "1";
    if (!user.emailVerified && !testMode) throw new Error("Confirm the email address first, then run this again.");
    if (user.platformRole === "SUPER_ADMIN") {
      console.log("That account is already the super admin.");
      return;
    }
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { platformRole: "SUPER_ADMIN" } }),
      db.session.deleteMany({ where: { userId: user.id } }),
      db.auditLog.create({
        data: { action: "system.super_admin_granted", targetType: "user", targetId: user.id, detail: { by: "command line", emailConfirmed: Boolean(user.emailVerified) } },
      }),
    ]);
    console.log("Done. Sign in again and switch on two-step login to open the staff screens.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
