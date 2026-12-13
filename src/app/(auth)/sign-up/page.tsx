import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/ui";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create an account"
      foot={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className="font-semibold text-white underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthShell>
  );
}
