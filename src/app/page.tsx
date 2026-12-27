import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/public-nav";
import { CtaBand, Eyebrow } from "@/components/public-sections";
import { billingOn } from "@/lib/billing";
import { getViewer } from "@/lib/dal";
import { getT } from "@/i18n/server";
import { homeStructuredData, jsonLd, publicPageMetadata } from "@/lib/seo";
import "./landing.css";

// Line icons for the feature cards, drawn on a 24 by 24 grid.
const ICONS = {
  balance: "M4 7h16v12H4zM4 11h16M15 15h2",
  proof: "M7 3h8l4 4v14H7zM10 13l2 2 4-4",
  bank: "M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  chat: "M4 5h16v11H9l-5 4z",
  paid: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-6 6-6s6 2 6 6M16 12l2 2 4-4",
};

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/");
}

export default async function Home() {
  const [t, viewer] = await Promise.all([getT(), getViewer()]);
  const start = viewer ? { href: "/account", label: t("nav.myAccount") } : { href: "/sign-up", label: t("common.createAccount") };
  const stats = [
    ["£0", t("land.statHeld")],
    [t("land.odaygaPrice"), t("land.odaygaLabel")],
    [t("land.memberPrice"), t("land.memberLabel")],
    ["2", t("land.statLang")],
  ] as const;
  const features = [
    ["balance", "land.f1Title", "land.f1Text"],
    ["proof", "land.f2Title", "land.f2Text"],
    ["bank", "land.f3Title", "land.f3Text"],
    ["link", "land.f4Title", "land.f4Text"],
    ["chat", "land.f5Title", "land.f5Text"],
    ["paid", "land.f6Title", "land.f6Text"],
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
    ["land.q5", "land.a5"],
    ["land.q6", "land.a6"],
    ["land.q7", "land.a7"],
    ["land.q8", "land.a8"],
  ] as const;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(homeStructuredData()) }} />
      <PublicHeader />
      <main className="lp">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div>
              <p className="lp-badge">
                <span aria-hidden />
                {t("land.tag")}
              </p>
              <h1>{t("home.title")}</h1>
              <p className="lp-lead">{t("home.lead")}</p>
              <div className="lp-cta">
                <Link href={start.href} className="lp-btn lp-pale">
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

            {/* An example of a group's screen, with made-up figures. */}
            <div className="lp-card">
              <p className="lp-chip" aria-hidden>
                <i>✓</i> Hodan +£20.00
              </p>
              <div className="lp-card-head">
                <div>
                  <Eyebrow>{t("land.example")}</Eyebrow>
                  <h2>{t("land.exampleGroup")}</h2>
                </div>
                <div className="lp-count">
                  <b>64%</b>
                </div>
              </div>
              <p className="lp-muted">{t("money.title")}</p>
              <p className="lp-balance">£640.00</p>
              <div className="lp-bar-track">
                <span />
              </div>
              <ul className="lp-rows">
                {["Amina", "Yusuf", "Hodan"].map((name) => (
                  <li key={name}>
                    <i aria-hidden>{name[0]}</i>
                    <span>{name}</span>
                    <b>+£20.00</b>
                  </li>
                ))}
              </ul>
              <Link href={start.href} className="lp-btn lp-solid lp-wide">
                Bixi Qaaraanka
              </Link>
            </div>
          </div>
        </section>

        <section className="lp-stats">
          <dl className="lp-wrap">
            {stats.map(([value, label]) => (
              <div key={label}>
                <dt>{value}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="lp-book" aria-labelledby="book-title">
          <div className="lp-wrap">
            <div className="lp-book-card">
              <div className="lp-book-text">
                <p className="lp-book-tag">{t("book.eyebrow")}</p>
                <h2 id="book-title">{t("book.title")}</h2>
                <p>{t("book.lead")}</p>
                <ul className="lp-book-facts">
                  <li>{t("land.bookFree")}</li>
                  <li>{t("land.bookTime")}</li>
                  <li>{t("land.bookVideo")}</li>
                </ul>
              </div>
              <div className="lp-book-go">
                <span className="lp-book-cal" aria-hidden>
                  <svg viewBox="0 0 24 24">
                    <path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3v3H8z" />
                  </svg>
                </span>
                <Link href="/book" className="lp-btn lp-pale">
                  {t("land.bookBtn")}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-head">
              <Eyebrow>{t("land.features")}</Eyebrow>
              <h2>{t("land.featTitle")}</h2>
            </div>
            <ul className="lp-features">
              {features.map(([icon, title, text]) => (
                <li key={title}>
                  <span aria-hidden>
                    <svg viewBox="0 0 24 24">
                      <path d={ICONS[icon]} />
                    </svg>
                  </span>
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                  {icon === "balance" && (
                    <div className="lp-mini" aria-hidden>
                      {[40, 55, 48, 70, 64, 85, 100].map((h) => (
                        <i key={h} style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  )}
                  {icon === "paid" && (
                    <div className="lp-faces" aria-hidden>
                      {["A", "Y", "H", "M", "S"].map((initial) => (
                        <i key={initial}>{initial}</i>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section lp-soft">
          <div className="lp-wrap">
            <div className="lp-head">
              <h2>{t("land.forTitle")}</h2>
            </div>
            <ul className="lp-for">
              {(["land.for1", "land.for2", "land.for3", "land.for4"] as const).map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-head">
              <Eyebrow>{t("land.how")}</Eyebrow>
              <h2>{t("home.howTitle")}</h2>
            </div>
            <ol className="lp-steps">
              {steps.map(([title, text], i) => (
                <li key={title}>
                  <span aria-hidden>{i + 1}</span>
                  <h3>{t(title).replace(/^\d+\.\s*/, "")}</h3>
                  <p>{t(text)}</p>
                </li>
              ))}
            </ol>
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
            <div className="lp-head">
              <Eyebrow>{t("land.pricing")}</Eyebrow>
              <h2>{t("land.priceTitle")}</h2>
            </div>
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
            {!billingOn() && <p className="lp-note">{t("land.feesOff")}</p>}
          </div>
        </section>

        <section id="faq" className="lp-section lp-soft">
          <div className="lp-wrap lp-faq-grid">
            <div>
              <Eyebrow>{t("land.faq")}</Eyebrow>
              <h2>{t("land.faqTitle")}</h2>
            </div>
            <div>
              {questions.map(([q, a]) => (
                <details key={q} className="lp-faq">
                  <summary>{t(q)}</summary>
                  <p>{t(a)}</p>
                </details>
              ))}
              <Link href="/help" className="lp-btn lp-line">
                {t("help.more")}
              </Link>
            </div>
          </div>
        </section>

        <CtaBand title={t("home.ctaTitle")} text={t("home.ctaText")} main={start} other={{ href: "/about", label: t("home.learnMore") }} />
      </main>
    </>
  );
}
