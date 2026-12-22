import Link from "next/link";

/** Small label with a diamond, above a heading. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="lp-eyebrow">{children}</p>;
}

/** The dark title band at the top of an inner page. */
export function PageHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <section className="lp-page-hero">
      <div className="lp-wrap">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
    </section>
  );
}

/** The closing call to action used at the bottom of public pages. */
export function CtaBand({ title, text, main, other }: { title: string; text?: string; main: { href: string; label: string }; other: { href: string; label: string } }) {
  return (
    <section className="lp-final">
      <div className="lp-wrap">
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        <div className="lp-cta">
          <Link href={main.href} className="lp-btn lp-pale">
            {main.label}
          </Link>
          <Link href={other.href} className="lp-btn lp-ghost">
            {other.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
