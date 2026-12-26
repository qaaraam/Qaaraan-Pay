import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Viewer } from "@/lib/dal";
import { allowed } from "@/lib/roles";
import { emailServiceOn, sendEmail } from "@/lib/email";

/**
 * Staff check that real emails go out. It only ever sends to the signed-in person's own address,
 * so the page cannot be used to email anyone else, and at most once a minute per person.
 */
export type TestEmailResult = { ok: boolean; message: string };

export function emailSetup() {
  return { service: emailServiceOn(), from: !!process.env.EMAIL_FROM };
}

export async function sendTestEmail(viewer: Viewer, now = new Date()): Promise<TestEmailResult> {
  if (!allowed(viewer, "staff.area")) return { ok: false, message: "Not allowed." };
  const setup = emailSetup();
  if (!setup.service) return { ok: false, message: "Email is not set up: RESEND_API_KEY is missing in Vercel." };
  if (!setup.from) return { ok: false, message: "Email is not set up: EMAIL_FROM is missing in Vercel." };

  const recent = await db.auditLog.findFirst({
    where: { action: "staff.sent_test_email", actorId: viewer.id, at: { gt: new Date(now.getTime() - 60_000) } },
    select: { id: true },
  });
  if (recent) return { ok: false, message: "Wait a minute before sending another test email." };

  const when = now.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" });
  const site = process.env.BETTER_AUTH_URL?.replace(/\/$/, "");
  const link = site ? `\n${site}\n` : "";
  try {
    await sendEmail({
      to: viewer.email,
      subject: "Qaaraan Pay test email",
      text: `This is a test email from Qaaraan Pay, sent on ${when} (UK time).\n\nIf you can read this, emails from the app are working.\n${link}`,
    });
  } catch (error) {
    const text = (error as Error).message;
    return { ok: false, message: text.startsWith("Email was not sent") ? text : `Could not reach the email service (${text}). Try again in a minute.` };
  }
  await audit({ action: "staff.sent_test_email", actorId: viewer.id, targetType: "user", targetId: viewer.id });
  return { ok: true, message: `Sent to ${viewer.email}. Check your inbox, and the spam folder too.` };
}
