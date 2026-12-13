import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  const address = typeof email === "string" ? email : "your email";
  return (
    <AuthShell title="Check your email">
      <p className="text-lg">
        We sent a link to <b className="break-all">{address}</b>. Open it to confirm your email, then you are signed in.
      </p>
      <p className="mt-4 text-mute">
        No email after a few minutes? Look in spam, or{" "}
        <Link href="/sign-in" className="font-semibold text-deep underline">
          sign in
        </Link>{" "}
        to get a new link.
      </p>
    </AuthShell>
  );
}
