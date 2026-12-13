import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, safeNext } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Sign in"
      foot={
        <>
          New here?{" "}
          <Link href={`/sign-up?next=${encodeURIComponent(safeNext(next))}`} className="font-semibold text-white underline">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm next={safeNext(next)} />
    </AuthShell>
  );
}
