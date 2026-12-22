import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_UPDATED, OPERATOR, legalDetailsReady } from "@/lib/legal";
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
  const link = "inline-flex min-h-11 items-center underline break-all";
  return (
    <footer className="border-t border-white/15 bg-deep px-4 py-8 text-white">
      <div className="mx-auto grid w-full max-w-5xl gap-6 sm:grid-cols-[1.2fr_1fr_auto]">
        <div className="grid content-start gap-3">
          <p className="flex items-center gap-2 text-xl font-bold">
            <Logo size={32} />
            Qaaraan Pay
          </p>
          <address className="text-white/75 not-italic">{OPERATOR.address}</address>
        </div>
        <div className="grid content-start">
          <a href={`tel:${OPERATOR.phoneLink}`} className={link}>
            {OPERATOR.phone}
          </a>
          {[OPERATOR.email, OPERATOR.infoEmail].map((email) => (
            <a key={email} href={`mailto:${email}`} className={link}>
              {email}
            </a>
          ))}
        </div>
        <nav className="flex flex-wrap content-start gap-x-6 sm:grid" aria-label="Legal">
          {(
            [
              ["/about", t("footer.about")],
              ["/privacy", t("footer.privacy")],
              ["/terms", t("footer.terms")],
            ] as const
          ).map(([href, label]) => (
            <Link key={href} href={href} className={link}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
