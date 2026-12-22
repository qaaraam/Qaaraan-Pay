import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_UPDATED, legalDetailsReady } from "@/lib/legal";
import { LangSwitch } from "@/components/lang-switch";
import { getT } from "@/i18n/server";
import { Logo } from "@/components/logo";

/** A detail still to be filled in before launch, shown so nobody mistakes it for the real thing. */
export function Missing({ children }: { children: ReactNode }) {
  return <span className="rounded bg-coral px-1 font-semibold text-ink">{children}</span>;
}

export async function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const t = await getT();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-deep">
          <Logo size={32} />
          Qaaraan Pay
        </Link>
        <LangSwitch light />
      </div>
      <h1 className="mt-6 text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-mute">Last updated {LEGAL_UPDATED}</p>
      {t.lang === "so" && <p className="mt-4 rounded-lg bg-soft px-4 py-3 font-semibold">{t("legal.englishOnly")}</p>}
      {!legalDetailsReady() && (
        <p role="status" className="mt-4 rounded-lg bg-coral px-4 py-3 font-semibold text-ink">
          Draft. Some details are still to be added before Qaaraan Pay opens to the public.
        </p>
      )}
      <div className="legal mt-8 grid gap-4 text-[17px] leading-relaxed">{children}</div>
    </main>
  );
}

export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="border-t border-line bg-white px-4 py-2 text-sm text-mute">
      <nav className="flex flex-wrap items-center justify-center gap-x-6" aria-label="Legal">
        {(
          [
            ["/about", t("footer.about")],
            ["/privacy", t("footer.privacy")],
            ["/terms", t("footer.terms")],
          ] as const
        ).map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center underline">
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
