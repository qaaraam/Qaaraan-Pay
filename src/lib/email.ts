import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Sends an email. In development it writes the email to .dev-mail/ and the terminal,
 * so links can be clicked without a mail service. A real provider (Resend) is added
 * before launch; until then production refuses to pretend an email was sent.
 */
export async function sendEmail(message: { to: string; subject: string; text: string }) {
  if (process.env.NODE_ENV === "production" && process.env.QP_SKIP_EMAIL_VERIFICATION === "1") {
    console.warn(`[email off] Not sent: ${message.subject}`);
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Email sending is not set up yet. Add the email provider before launch.");
  }
  const dir = path.resolve(".dev-mail");
  await fs.mkdir(dir, { recursive: true });
  const safeTo = message.to.replace(/[^a-z0-9@._-]/gi, "_");
  const file = path.join(dir, `${Date.now()}-${safeTo}.txt`);
  await fs.writeFile(file, `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`);
  console.log(`[dev email] ${message.subject} -> ${message.to} (${file})`);
}
