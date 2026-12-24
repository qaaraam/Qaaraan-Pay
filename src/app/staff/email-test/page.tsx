import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { emailSetup } from "@/lib/email-test";
import { TestEmailForm } from "../staff-forms";

export const metadata: Metadata = { title: "Test email" };

export default async function TestEmailPage() {
  const viewer = await requireStaff("staff.area");
  const setup = emailSetup();
  const row = (label: string, ok: boolean) => (
    <li className="flex justify-between gap-3 border-b border-line py-2">
      <span>{label}</span>
      <span className={`font-semibold ${ok ? "text-good" : "text-bad"}`}>{ok ? "Set" : "Missing"}</span>
    </li>
  );
  return (
    <div className="grid max-w-xl gap-5">
      <h1 className="text-3xl font-bold">Test email</h1>
      <p className="text-mute">Sends one short test email to your own address, to check that emails from the app arrive. It cannot send to anyone else.</p>
      <ul className="rounded-xl border border-line px-4">
        {row("Email service (RESEND_API_KEY)", setup.service)}
        {row("Sender address (EMAIL_FROM)", setup.from)}
      </ul>
      <TestEmailForm email={viewer.email} ready={setup.service && setup.from} />
    </div>
  );
}
