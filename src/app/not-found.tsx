import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { PublicHeader } from "@/components/public-nav";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("notFound.title") };
}

export default async function NotFound() {
  const t = await getT();
  return (
    <>
      <PublicHeader />
      <main className="flex flex-1 flex-col items-center justify-center bg-soft px-4 py-20 text-center">
        <p className="text-7xl font-bold text-deep">404</p>
        <h1 className="mt-4 text-3xl font-bold">{t("notFound.title")}</h1>
        <p className="mt-3 max-w-md text-mute">{t("notFound.text")}</p>
        <ButtonLink href="/" className="mt-8">
          {t("notFound.home")}
        </ButtonLink>
      </main>
    </>
  );
}
