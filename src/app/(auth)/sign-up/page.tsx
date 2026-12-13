import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, safeNext } from "@/components/ui";
import { getT } from "@/i18n/server";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("signUp.title") };
}

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const next = safeNext((await searchParams).next);
  const t = await getT();
  return (
    <AuthShell
      title={t("signUp.title")}
      foot={
        <>
          {t("signUp.have")}{" "}
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-white underline">
            {t("common.signIn")}
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
    </AuthShell>
  );
}
