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
        <section className="bg-deep text-white">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-10 px-4 py-12 md:grid-cols-[1.3fr_1fr]">
            <div>
              <h1 className="text-4xl leading-[1.05] font-bold sm:text-5xl">{t("home.title")}</h1>
              <p className="mt-5 max-w-xl text-lg text-lime">{t("home.lead")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/sign-up" className="!bg-lime !text-ink">
                  {t("common.createAccount")}
                </ButtonLink>
                <ButtonLink href="/sign-in" variant="plain">
                  {t("common.signIn")}
                </ButtonLink>
              </div>
            </div>
            <ul className="grid gap-3 rounded-2xl bg-lime p-6 text-ink">
              {features.map(([title, text]) => (
                <li key={title}>
                  <b className="block text-lg">{t(title)}</b>
                  {t(text)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-white px-4 py-14">
          <div className="mx-auto w-full max-w-5xl">
            <h2 className="text-3xl font-bold">{t("home.howTitle")}</h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-3">
              {steps.map(([title, text]) => (
                <li key={title} className="rounded-2xl border border-line p-6">
                  <b className="block text-xl font-bold text-deep">{t(title)}</b>
                  <p className="mt-2 text-mute">{t(text)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-soft px-4 py-14">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-6 sm:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-3xl font-bold">{t("home.ctaTitle")}</h2>
              <p className="mt-2 max-w-xl text-mute">{t("home.ctaText")}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/sign-up">{t("common.createAccount")}</ButtonLink>
              <ButtonLink href="/about" variant="plain">
                {t("home.learnMore")}
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
