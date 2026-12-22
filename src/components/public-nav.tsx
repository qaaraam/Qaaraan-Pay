import Link from "next/link";
import { Logo } from "@/components/logo";
import { LangSwitch } from "@/components/lang-switch";
import { Menu } from "@/components/menu";
import { getViewer } from "@/lib/dal";
import { getT } from "@/i18n/server";
import "@/app/landing.css";

/**
 * Header for public pages. Full links on computers; a menu button on phones.
 * A signed-in visitor gets a link to their account instead of Sign in.
 */
export async function PublicHeader() {
  const [t, viewer] = await Promise.all([getT(), getViewer()]);
  const links = [
    ["/", t("nav.home")],
    ["/#features", t("land.features")],
    ["/#how", t("land.how")],
    ["/#price", t("land.pricing")],
    ["/#faq", t("land.faq")],
    ["/about", t("nav.about")],
  ] as const;
  const account = viewer ? (
    <Link href="/account" className="lp-btn lp-gold lp-small">
      {t("nav.myAccount")}
    </Link>
  ) : (
    <Link href="/sign-in" className="lp-btn lp-gold lp-small">
      {t("common.signIn")}
    </Link>
  );
  const items = links.map(([href, label]) => (
    <a key={href} href={href}>
      {label}
    </a>
  ));

  return (
    <header className="lp-header">
      <div className="lp-wrap lp-bar">
        <Link href="/" className="lp-brand">
          <Logo size={34} />Qaaraan Pay
        </Link>
        <nav className="lp-links">{items}</nav>
        <div className="lp-actions">
          <LangSwitch />
          {account}
          <Menu label={t("nav.menu")}>
            {items}
            {!viewer && <a href="/sign-up">{t("common.createAccount")}</a>}
          </Menu>
        </div>
      </div>
    </header>
  );
}
