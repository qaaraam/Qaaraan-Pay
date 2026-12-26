import type { Metadata } from "next";
import { PublicHeader } from "@/components/public-nav";
import { CtaBand, PageHero } from "@/components/public-sections";
import { getT } from "@/i18n/server";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/about");
}

export default async function AboutPage() {
  const t = await getT();
  const sections = [
    ["about.whyTitle", "about.whyText"],
    ["about.howTitle", "about.howText"],
    ["about.privacyTitle", "about.privacyText"],
    ["about.whoTitle", "about.whoText"],
  ] as const;

  return (
    <>
      <PublicHeader />
      <main className="lp">
        <PageHero eyebrow={t("nav.about")} title={t("about.title")} intro={t("about.lead")} />
        <section className="lp-section">
          <div className="lp-wrap lp-about">
            {sections.map(([title, text]) => (
              <article key={title}>
                <h2>{t(title)}</h2>
                <p>{t(text)}</p>
              </article>
            ))}
          </div>
        </section>
        <CtaBand title={t("about.cta")} main={{ href: "/sign-up", label: t("common.createAccount") }} other={{ href: "/sign-in", label: t("common.signIn") }} />
      </main>
    </>
  );
}
