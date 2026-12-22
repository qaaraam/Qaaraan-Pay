import Link from "next/link";
import { LangSwitch } from "@/components/lang-switch";
import { ButtonLink } from "@/components/ui";
import { getViewer } from "@/lib/dal";
import { getT } from "@/i18n/server";

/**
 * Header for public pages (home, about). Signed-out visitors see Sign in / Create an
 * account; a signed-in visitor sees a link straight back to their account instead.
 */
export async function PublicHeader() {
  const [t, viewer] = await Promise.all([getT(), getViewer()]);
  return (
    <header className="bg-deep text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="text-xl font-bold">
          Qaaraan Pay
        </Link>
        <nav className="flex flex-wrap items-center gap-1">
          <LangSwitch />
          <Link href="/" className="hidden rounded-lg sm:block px-3 py-2 font-semibold text-lime hover:bg-white/10">
            {t("nav.home")}
          </Link>
          <Link href="/about" className="hidden rounded-lg sm:block px-3 py-2 font-semibold text-lime hover:bg-white/10">
            {t("nav.about")}
          </Link>
          {viewer ? (
            <ButtonLink href="/account" className="!bg-lime !text-ink">
              {t("nav.myAccount")}
            </ButtonLink>
          ) : (
            <>
              <Link href="/sign-in" className="rounded-lg px-3 py-2 font-semibold text-lime hover:bg-white/10">
                {t("common.signIn")}
              </Link>
              <ButtonLink href="/sign-up" className="hidden !bg-lime !text-ink sm:inline-flex">
                {t("common.createAccount")}
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
