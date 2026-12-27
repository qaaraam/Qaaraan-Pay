import Link from "next/link";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { Menu } from "@/components/menu";
import { NavLinks } from "@/components/nav-links";
import { getViewer } from "@/lib/dal";
import { OPERATOR } from "@/lib/legal";
import { getT } from "@/i18n/server";
import "@/app/landing.css";

/**
 * Header for public pages: a thin contact bar on wider screens, then the menu, which stays on screen.
 * A signed-in visitor gets a link to their account instead of Sign in and Create account.
 */
export async function PublicHeader() {
  const [t, viewer] = await Promise.all([getT(), getViewer()]);
  const links = [
    ["/", t("nav.home")],
    ["/#features", t("land.features")],
    ["/#how", t("land.how")],
    ["/#price", t("land.pricing")],
    ["/help", t("nav.help")],
    ["/about", t("nav.about")],
  ] as const;
  const main = viewer ? { href: "/account", label: t("nav.myAccount") } : { href: "/sign-up", label: t("common.createAccount") };

  return (
    <>
      <div className="lp-top">
        <div className="lp-wrap">
          <p>
            <span aria-hidden />
            {t("land.trust1")}
          </p>
          <div>
            <Link href="/book">{t("nav.book")}</Link>
            <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
            <LangSwitch />
          </div>
        </div>
      </div>
      <header className="lp-header">
        <div className="lp-wrap lp-bar">
          <Link href="/" className="lp-brand">
            <Logo size={40} />
            <span>
              <b>Qaaraan Pay</b>
              <small>{t("land.tag")}</small>
            </span>
          </Link>
          <nav className="lp-links">
            <NavLinks links={[...links]} />
          </nav>
          <div className="lp-actions">
            <span className="lp-lang">
              <LangSwitch light />
            </span>
            {!viewer && (
              <Link href="/sign-in" className="lp-signin">
                {t("common.signIn")}
              </Link>
            )}
            <Link href={main.href} className="lp-join">
              {main.label}
            </Link>
            <Menu label={t("nav.menu")}>
              {[...links, ["/book", t("nav.book")] as const].map(([href, label]) => (
                <a key={href} href={href}>
                  {label}
                  <span aria-hidden>→</span>
                </a>
              ))}
              <Link href={main.href} className="lp-btn lp-solid">
                {main.label}
              </Link>
              {!viewer && (
                <Link href="/sign-in" className="lp-btn lp-line">
                  {t("common.signIn")}
                </Link>
              )}
              <div className="lp-menu-lang">
                <LangSwitch light />
              </div>
            </Menu>
          </div>
        </div>
      </header>
    </>
  );
}
