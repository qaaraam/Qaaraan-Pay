import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { CLOSE_WORD, closeBlocker } from "@/lib/data-rights";
import { rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";
import { CloseForm } from "./close-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("close.title") };
}

export default async function ClosePage() {
  const viewer = await requireViewer();
  const t = await getT();
  const blocker = await closeBlocker(viewer);
  return (
    <div className="grid max-w-2xl gap-6">
      <h1 className="text-4xl font-bold">{t("close.title")}</h1>
      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{t("close.what")}</h2>
        <ul className="grid list-disc gap-2 pl-5">
          <li>{t("close.l1")}</li>
          <li>{t("close.l2")}</li>
          <li>{t("close.l3")}</li>
          <li>{rich(t("close.l4"), { stay: <strong>{t("close.stay")}</strong> })}</li>
          <li>{t("close.l5")}</li>
        </ul>
        <p>
          {t("close.copyFirst")}{" "}
          <a href="/account/data" className="font-semibold underline">
            {t("account.download")}
          </a>
        </p>
      </section>
      {blocker ? (
        <Alert>{t.msg(blocker)}</Alert>
      ) : (
        <section className="grid gap-4 rounded-2xl border border-bad/40 p-6">
          <CloseForm word={CLOSE_WORD} />
        </section>
      )}
      <Link href="/account" className="font-semibold underline">
        {t("close.keep")}
      </Link>
    </div>
  );
}
