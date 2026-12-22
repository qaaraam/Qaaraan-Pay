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
  const columns = [
    [t("foot.explore"), [["/", t("nav.home")], ["/#features", t("land.features")], ["/#how", t("land.how")], ["/#price", t("land.pricing")], ["/about", t("footer.about")]]],
    [t("foot.account"), [["/sign-up", t("common.createAccount")], ["/sign-in", t("common.signIn")], ["/#faq", t("land.faq")]]],
    [t("foot.policies"), [["/privacy", t("footer.privacy")], ["/terms", t("footer.terms")]]],
  ] as const;
  const link = "inline-flex min-h-9 items-center break-all hover:text-white hover:underline";
  return (
    <footer className="bg-deep text-white/75">
      <div aria-hidden className="h-[3px] bg-gradient-to-r from-transparent via-brand to-transparent" />
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 py-12 lg:grid-cols-[1.2fr_3fr]">
          <div className="max-w-sm">
            <p className="flex items-center gap-2.5 font-display text-2xl text-white">
              <Logo size={40} />
              Qaaraan Pay
            </p>
            <p className="mt-4">{t("home.title")}</p>
            <address className="mt-3 text-sm not-italic">{OPERATOR.address}</address>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            {columns.map(([title, links]) => (
              <nav key={title} aria-label={title}>
                <p className="text-xs font-bold tracking-[0.18em] text-lime uppercase">{title}</p>
                <ul className="mt-3">
                  {links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className={link}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="font-semibold text-white">{t("foot.contact")}</p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-6">
            <a href={`tel:${OPERATOR.phoneLink}`} className={link}>
              {OPERATOR.phone}
            </a>
            {[OPERATOR.email, OPERATOR.infoEmail].map((email) => (
              <a key={email} href={`mailto:${email}`} className={link}>
                {email}
              </a>
            ))}
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-5 text-sm">
          <p>© {new Date().getFullYear()} Qaaraan Pay</p>
          <a href="#" className="inline-flex min-h-10 items-center rounded-full border border-white/15 px-4 hover:text-white">
            {t("foot.top")}
          </a>
        </div>
      </div>
    </footer>
  );
}
