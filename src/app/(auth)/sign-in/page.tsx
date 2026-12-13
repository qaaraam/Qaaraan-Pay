import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, safeNext } from "@/components/ui";
import { getT } from "@/i18n/server";
import { SignInForm } from "./sign-in-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("common.signIn") };
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  const t = await getT();
  return (
    <AuthShell
      title={t("common.signIn")}
      foot={
        <>
          {t("signIn.newHere")}{" "}
          <Link href={`/sign-up?next=${encodeURIComponent(safeNext(next))}`} className="font-semibold text-white underline">
            {t("common.createAccount")}
          </Link>
        </>
      }
    >
      <SignInForm next={safeNext(next)} />
    </AuthShell>
  );
}
