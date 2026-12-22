import Link from "next/link";
import { HeroArt } from "@/components/hero-art";
import { PublicHeader } from "@/components/public-nav";
import { billingOn } from "@/lib/billing";
import { getViewer } from "@/lib/dal";
import { getT } from "@/i18n/server";
import "./landing.css";

export default async function Home() {
  const [t, viewer] = await Promise.all([getT(), getViewer()]);
  const start = viewer ? { href: "/account", label: t("nav.myAccount") } : { href: "/sign-up", label: t("common.createAccount") };
  const features = [
    ["£", "land.f1Title", "land.f1Text"],
    ["✓", "land.f2Title", "land.f2Text"],
    ["↑", "land.f3Title", "land.f3Text"],
    ["↗", "land.f4Title", "land.f4Text"],
    ["✉", "land.f5Title", "land.f5Text"],
    ["◎", "land.f6Title", "land.f6Text"],
  ] as const;
  const steps = [
    ["home.step1Title", "home.step1Text"],
    ["home.step2Title", "home.step2Text"],
    ["home.step3Title", "home.step3Text"],
  ] as const;
  const safety = [
    ["home.privateTitle", "home.privateText"],
    ["home.honestTitle", "home.honestText"],
    ["home.safeTitle", "home.safeText"],
  ] as const;
  const questions = [
    ["land.q1", "land.a1"],
    ["land.q2", "land.a2"],
    ["land.q3", "land.a3"],
    ["land.q4", "land.a4"],
  ] as const;

  return (
    <>
      <PublicHeader />
      <main className="lp">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div>
              <h1>{t("home.title")}</h1>
              <p className="lp-lead">{t("home.lead")}</p>
              <div className="lp-cta">
                <Link href={start.href} className="lp-btn lp-gold">
                  {start.label}
                </Link>
                <a href="#how" className="lp-btn lp-ghost">
                  {t("land.how")}
                </a>
              </div>
              <ul className="lp-trust">
                <li>{t("land.trust1")}</li>
                <li>{t("land.trust2")}</li>
                <li>{t("land.trust3")}</li>
              </ul>
            </div>
            <HeroArt label={t("land.heroAlt")} example={t("land.example")} balance={t("money.title")} />
          </div>
        </section>

        <section id="features" className="lp-section">
          <div className="lp-wrap">
            <h2>{t("land.featTitle")}</h2>
            <ul className="lp-features">
              {features.map(([icon, title, text]) => (
                <li key={title}>
                  <span aria-hidden>{icon}</span>
                  <div>
                    <h3>{t(title)}</h3>
                    <p>{t(text)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how" className="lp-section lp-soft">
          <div className="lp-wrap">
            <h2>{t("home.howTitle")}</h2>
            <ol className="lp-steps">
              {steps.map(([title, text]) => (
                <li key={title}>
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap">
            <h2>{t("land.forTitle")}</h2>
            <ul className="lp-for">
              {(["land.for1", "land.for2", "land.for3", "land.for4"] as const).map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section lp-dark">
          <div className="lp-wrap">
            <ul className="lp-safety">
              {safety.map(([title, text]) => (
                <li key={title}>
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="price" className="lp-section">
          <div className="lp-wrap">
            <h2>{t("land.priceTitle")}</h2>
            <div className="lp-price">
              <div>
                <strong>{t("land.odaygaPrice")}</strong>
                <p>{t("land.odaygaLabel")}</p>
              </div>
              <div>
                <strong>{t("land.memberPrice")}</strong>
                <p>{t("land.memberLabel")}</p>
              </div>
            </div>
            {!billingOn() && <p className="lp-note">{t("land.testFree")}</p>}
          </div>
        </section>

        <section id="faq" className="lp-section lp-soft">
          <div className="lp-wrap lp-narrow">
            <h2>{t("land.faqTitle")}</h2>
            {questions.map(([q, a]) => (
              <details key={q} className="lp-faq">
                <summary>{t(q)}</summary>
                <p>{t(a)}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap">
            <div className="lp-final">
              <h2>{t("home.ctaTitle")}</h2>
              <p>{t("home.ctaText")}</p>
              <div className="lp-cta">
                <Link href={start.href} className="lp-btn lp-black">
                  {start.label}
                </Link>
                <Link href="/about" className="lp-btn lp-outline">
                  {t("home.learnMore")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
