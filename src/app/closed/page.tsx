import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account closed" };

export default function ClosedPage() {
  return (
    <main className="mx-auto grid max-w-xl gap-4 px-5 py-16">
      <h1 className="text-4xl font-bold">Your account is closed</h1>
      <p className="text-lg">Your personal details are removed and you are signed out. Thank you for using Qaaraan Pay.</p>
      <Link href="/" className="font-semibold underline">
        Back to the home page
      </Link>
    </main>
  );
}
