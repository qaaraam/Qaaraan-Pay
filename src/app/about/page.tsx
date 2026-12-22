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
            <h1 className="text-3xl leading-tight font-bold sm:text-4xl">{t("about.title")}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/80">{t("about.lead")}</p>
          </div>
        </section>

        <section className="bg-white px-4 py-12">
          <div className="mx-auto grid w-full max-w-3xl gap-3">
            {sections.map(([title, text]) => (
              <div key={title} className="rounded-3xl bg-soft p-5">
                <h2 className="text-xl font-bold">{t(title)}</h2>
                <p className="mt-2 text-lg text-ink">{t(text)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-line px-4 py-10">
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-6">
            <h2 className="text-xl font-bold">{t("about.cta")}</h2>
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
