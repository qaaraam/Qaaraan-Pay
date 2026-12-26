import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/public-nav";
import { PageHero } from "@/components/public-sections";
import { getT } from "@/i18n/server";
import { billingOn } from "@/lib/billing";
import { OPERATOR } from "@/lib/legal";
import { publicPageMetadata } from "@/lib/seo";
import { helpTopics } from "./topics";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/help");
}

export default async function HelpPage() {
  const t = await getT();
  const topics = helpTopics(billingOn());

  return (
    <>
      <PublicHeader />
      <main className="lp">
        <PageHero eyebrow={t("nav.help")} title={t("help.title")} intro={t("help.lead")} />
        <section className="lp-section">
          <div className="lp-wrap lp-help">
            <nav aria-label={t("nav.help")}>
              {topics.map((topic) => (
                <a key={topic.id} href={`#${topic.id}`}>
                  {t(topic.title)}
                </a>
              ))}
            </nav>
            <div>
              {topics.map((topic) => (
                <section key={topic.id} id={topic.id}>
                  <h2>{t(topic.title)}</h2>
                  {topic.questions.map(([q, a]) => (
                    <details key={q} className="lp-faq">
                      <summary>{t(q)}</summary>
                      <p>{t(a)}</p>
                    </details>
                  ))}
                </section>
              ))}
              <section id="contact" className="lp-help-contact">
                <h2>{t("help.stillTitle")}</h2>
                <p>{t("help.stillText")}</p>
                <div>
                  <a href={`tel:${OPERATOR.phoneLink}`} className="lp-btn lp-solid">
                    {OPERATOR.phone}
                  </a>
                  <a href={`mailto:${OPERATOR.email}`} className="lp-btn lp-line">
                    {OPERATOR.email}
                  </a>
                  <Link href="/account/feedback" className="lp-btn lp-line">
                    {t("nav.feedback")}
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
