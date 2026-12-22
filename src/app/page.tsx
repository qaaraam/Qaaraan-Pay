import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { PublicHeader } from "@/components/public-nav";
import { getT } from "@/i18n/server";

export default async function Home() {
  const t = await getT();
  const steps = [
    ["home.step1Title", "home.step1Text"],
    ["home.step2Title", "home.step2Text"],
    ["home.step3Title", "home.step3Text"],
  ] as const;
  const features = [
    ["home.privateTitle", "home.privateText"],
    ["home.honestTitle", "home.honestText"],
    ["home.safeTitle", "home.safeText"],
  ] as const;

  return (
    <>
      <PublicHeader />
      <main className="flex flex-1 flex-col">
        <section className="bg-deep px-4 pt-8 pb-12 text-white">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-8 md:grid-cols-[1.3fr_1fr]">
            <div>
              <h1 className="text-4xl leading-tight font-bold sm:text-5xl">{t("home.title")}</h1>
              <p className="mt-4 max-w-xl text-lg text-white/80">{t("home.lead")}</p>
            </div>
            <div className="grid gap-3">
              <ButtonLink href="/sign-up" className="min-h-14 !bg-lime !text-ink">
                {t("common.createAccount")}
              </ButtonLink>
              <ButtonLink href="/sign-in" variant="plain" className="min-h-14 !border-white/30 !bg-transparent !text-white">
                {t("common.signIn")}
              </ButtonLink>
            </div>
          </div>
        </section>

        <section className="px-4 py-10">
          <ul className="mx-auto grid w-full max-w-5xl gap-3 sm:grid-cols-3">
            {features.map(([title, text]) => (
              <li key={title} className="rounded-3xl bg-soft p-5">
                <span aria-hidden className="mb-3 block h-2 w-10 rounded-full bg-lime" />
                <b className="block text-xl">{t(title)}</b>
                <p className="mt-1 text-mute">{t(text)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="px-4 pb-10">
          <div className="mx-auto w-full max-w-5xl">
            <h2 className="text-xl font-bold">{t("home.howTitle")}</h2>
            <ol className="mt-4 divide-y divide-line">
              {steps.map(([title, text]) => (
                <li key={title} className="py-4">
                  <b className="block text-lg">{t(title)}</b>
                  <p className="mt-1 max-w-2xl text-mute">{t(text)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-4 pb-10">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-5 rounded-3xl bg-deep p-6 text-white sm:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-xl font-bold">{t("home.ctaTitle")}</h2>
              <p className="mt-2 max-w-xl text-white/80">{t("home.ctaText")}</p>
            </div>
            <div className="grid gap-3">
              <ButtonLink href="/sign-up" className="!bg-lime !text-ink">
                {t("common.createAccount")}
              </ButtonLink>
              <Link href="/about" className="inline-flex min-h-11 items-center justify-center font-semibold underline">
                {t("home.learnMore")}
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
