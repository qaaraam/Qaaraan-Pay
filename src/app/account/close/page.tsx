import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { CLOSE_WORD, closeBlocker } from "@/lib/data-rights";
import { CloseForm } from "./close-form";

export const metadata: Metadata = { title: "Close your account" };

export default async function ClosePage() {
  const viewer = await requireViewer();
  const blocker = await closeBlocker(viewer);
  return (
    <div className="grid max-w-2xl gap-6">
      <h1 className="text-4xl font-bold">Close your account</h1>
      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">What happens</h2>
        <ul className="grid list-disc gap-2 pl-5">
          <li>Your name, email, password and two-step login are removed. You are signed out everywhere.</li>
          <li>Your £1 a month stops, so you are not charged again.</li>
          <li>Your chat messages are wiped, and your proof photos and notes are deleted.</li>
          <li>
            Your past payments <strong>stay</strong> in your group&apos;s statement as &quot;Former member&quot;, so the group&apos;s totals stay
            right.
          </li>
          <li>This cannot be undone. To use Qaaraan Pay again, you would make a new account.</li>
        </ul>
        <p>
          Want a copy first?{" "}
          <a href="/account/data" className="font-semibold underline">
            Download my data
          </a>
        </p>
      </section>
      {blocker ? (
        <Alert>{blocker}</Alert>
      ) : (
        <section className="grid gap-4 rounded-2xl border border-bad/40 p-6">
          <CloseForm word={CLOSE_WORD} />
        </section>
      )}
      <Link href="/account" className="font-semibold underline">
        Keep my account
      </Link>
    </div>
  );
}
