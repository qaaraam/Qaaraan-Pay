import { ButtonLink } from "@/components/ui";
import { getT } from "@/i18n/server";

export default async function Home() {
  const t = await getT();
  return (
    <main className="flex flex-1 flex-col bg-deep text-white">
      <div className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 py-12 md:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="mb-4 text-xl font-bold">Qaaraan Pay</p>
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
          {(
            [
              ["home.privateTitle", "home.privateText"],
              ["home.honestTitle", "home.honestText"],
              ["home.safeTitle", "home.safeText"],
            ] as const
          ).map(([title, text]) => (
            <li key={title}>
              <b className="block text-lg">{t(title)}</b>
              {t(text)}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
