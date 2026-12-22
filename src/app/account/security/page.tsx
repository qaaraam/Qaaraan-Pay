import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { getT } from "@/i18n/server";
import { ChangePassword } from "./change-password";
import { TwoStep } from "./two-step";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("security.title") };
}

export default async function SecurityPage({ searchParams }: PageProps<"/account/security">) {
  const viewer = await requireViewer();
  const t = await getT();
  const { required } = await searchParams;
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <div>
        <Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-deep underline">
          ← {t("nav.account")}
        </Link>
      </div>
      <h1 className="text-3xl leading-tight font-bold">{t("security.title")}</h1>
      {required === "staff" && !viewer.twoFactorEnabled && <Alert>{t("security.staffNeed")}</Alert>}
      <TwoStep enabled={viewer.twoFactorEnabled} />
      <ChangePassword />
    </div>
  );
}
