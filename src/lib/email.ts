import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Sends an email.
 * - With RESEND_API_KEY set: sends through Resend, from EMAIL_FROM (a verified address on our domain).
 * - In development without it: writes the email to .dev-mail/ and the terminal, so links can be clicked.
 * - Live without it: test mode (QP_SKIP_EMAIL_VERIFICATION=1) skips quietly; otherwise it refuses,
 *   so the app never pretends an email was sent.
 *
 * Emails never carry group data (names, amounts, reasons, messages): they say something happened
 * and link to the app, where the details stay behind sign-in.
 */
export type Email = { to: string; subject: string; text: string };

export function emailServiceOn() {
  return !!process.env.RESEND_API_KEY;
}

export async function sendEmail(message: Email) {
  if (emailServiceOn()) return sendWithResend(message);
  if (process.env.NODE_ENV === "production" && process.env.QP_SKIP_EMAIL_VERIFICATION === "1") {
    console.warn(`[email off] Not sent: ${message.subject}`);
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Email sending is not set up yet. Add RESEND_API_KEY and EMAIL_FROM.");
  }
  const dir = path.resolve(".dev-mail");
  await fs.mkdir(dir, { recursive: true });
  const safeTo = message.to.replace(/[^a-z0-9@._-]/gi, "_");
  const file = path.join(dir, `${Date.now()}-${safeTo}.txt`);
  await fs.writeFile(file, `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`);
  console.log(`[dev email] ${message.subject} -> ${message.to} (${file})`);
}

async function sendWithResend(message: Email) {
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error("EMAIL_FROM is not set, for example: Qaaraan Pay <hello@yourdomain>.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // Resend's error text has no secrets; the key is never logged.
    throw new Error(`Email was not sent (Resend ${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
}

/**
 * For notices (not sign-in emails): a failed email must never stop the action that caused it.
 * Live without an email service, notices are skipped.
 */
export async function sendNotice(message: Email) {
  if (!emailServiceOn() && process.env.NODE_ENV === "production") return;
  try {
    await sendEmail(message);
  } catch (error) {
    console.error(`[email] Notice not sent: ${(error as Error).message}`);
  }
}
