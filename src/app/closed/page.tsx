import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("closed.title") };
}

export default async function ClosedPage() {
  const t = await getT();
  return (
    <main className="mx-auto my-10 grid w-[calc(100%-2rem)] max-w-xl gap-4 rounded-3xl bg-soft p-6">
      <h1 className="text-3xl font-bold">{t("closed.title")}</h1>
      <p className="text-lg">{t("closed.text")}</p>
      <Link href="/" className="font-semibold underline">
        {t("closed.home")}
      </Link>
    </main>
  );
}
