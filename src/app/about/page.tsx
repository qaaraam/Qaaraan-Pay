import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { PublicHeader } from "@/components/public-nav";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("about.title") };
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
      <main className="flex flex-1 flex-col">
        <section className="bg-deep px-4 py-12 text-white">
          <div className="mx-auto w-full max-w-3xl">
            <h1 className="text-4xl leading-tight font-bold sm:text-5xl">{t("about.title")}</h1>
            <p className="mt-5 max-w-xl text-lg text-lime">{t("about.lead")}</p>
          </div>
        </section>

        <section className="bg-white px-4 py-12">
          <div className="mx-auto grid w-full max-w-3xl gap-8">
            {sections.map(([title, text]) => (
              <div key={title}>
                <h2 className="text-2xl font-bold text-deep">{t(title)}</h2>
                <p className="mt-2 text-lg text-ink">{t(text)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-soft px-4 py-12">
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-6">
            <h2 className="text-2xl font-bold">{t("about.cta")}</h2>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/sign-up">{t("common.createAccount")}</ButtonLink>
              <ButtonLink href="/sign-in" variant="plain">
                {t("common.signIn")}
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
