import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("closed.title") };
}

export default async function ClosedPage() {
  const t = await getT();
  return (
    <main className="mx-auto grid max-w-xl gap-4 px-5 py-16">
      <h1 className="text-3xl font-bold">{t("closed.title")}</h1>
      <p className="text-lg">{t("closed.text")}</p>
      <Link href="/" className="font-semibold underline">
        {t("closed.home")}
      </Link>
    </main>
  );
}
