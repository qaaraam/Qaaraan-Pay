import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/ui";
import { rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("check.title") };
}

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  const t = await getT();
  const address = typeof email === "string" ? email : t("check.yourEmail");
  return (
    <AuthShell title={t("check.title")}>
      <p className="text-lg">{rich(t("check.sent"), { email: <b className="break-all">{address}</b> })}</p>
      <p className="mt-4 text-mute">
        {rich(t("check.none"), {
          signIn: (
            <Link href="/sign-in" className="font-semibold text-deep underline">
              {t("check.signIn")}
            </Link>
          ),
        })}
      </p>
    </AuthShell>
  );
}
