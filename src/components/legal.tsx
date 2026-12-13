import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_UPDATED, legalDetailsReady } from "@/lib/legal";

/** A detail still to be filled in before launch, shown so nobody mistakes it for the real thing. */
export function Missing({ children }: { children: ReactNode }) {
  return <span className="rounded bg-coral px-1 font-semibold text-ink">{children}</span>;
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
      <Link href="/" className="font-bold text-deep">
        Qaaraan Pay
      </Link>
      <h1 className="mt-6 text-4xl font-bold">{title}</h1>
      <p className="mt-2 text-mute">Last updated {LEGAL_UPDATED}</p>
      {!legalDetailsReady() && (
        <p role="status" className="mt-4 rounded-lg bg-coral px-4 py-3 font-semibold text-ink">
          Draft. Some details are still to be added before Qaaraan Pay opens to the public.
        </p>
      )}
      <div className="legal mt-8 grid gap-4 text-[17px] leading-relaxed">{children}</div>
    </main>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white px-5 py-4 text-sm text-mute">
      <nav className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2" aria-label="Legal">
        <span>Qaaraan Pay</span>
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
        <Link href="/terms" className="underline">
          Terms
        </Link>
      </nav>
    </footer>
  );
}
