import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_UPDATED, legalDetailsReady } from "@/lib/legal";
import { setLangAction } from "@/i18n/actions";
import { somaliOn } from "@/i18n/config";
import { getT } from "@/i18n/server";

/** A detail still to be filled in before launch, shown so nobody mistakes it for the real thing. */
export function Missing({ children }: { children: ReactNode }) {
  return <span className="rounded bg-coral px-1 font-semibold text-ink">{children}</span>;
}

export async function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const t = await getT();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
      <Link href="/" className="font-bold text-deep">
        Qaaraan Pay
      </Link>
      <h1 className="mt-6 text-4xl font-bold">{title}</h1>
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
    <footer className="border-t border-line bg-white px-5 py-4 text-sm text-mute">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legal">
          <span>Qaaraan Pay</span>
          <Link href="/about" className="underline">
            {t("footer.about")}
          </Link>
          <Link href="/privacy" className="underline">
            {t("footer.privacy")}
          </Link>
          <Link href="/terms" className="underline">
            {t("footer.terms")}
          </Link>
        </nav>
        {somaliOn() && (
          <form action={setLangAction} className="flex items-center gap-1" aria-label={t("footer.language")}>
            {(
              [
                ["en", "English"],
                ["so", "Soomaali"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="submit"
                name="lang"
                value={code}
                lang={code}
                aria-pressed={t.lang === code}
                className={`min-h-11 rounded-lg px-3 font-semibold ${t.lang === code ? "bg-deep text-white" : "text-ink underline"}`}
              >
                {label}
              </button>
            ))}
          </form>
        )}
      </div>
    </footer>
  );
}
