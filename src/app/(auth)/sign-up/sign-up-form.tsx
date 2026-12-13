"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { TERMS_VERSION } from "@/lib/legal";

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    if (form.get("terms") !== "yes") {
      setError("Please agree to the terms of use and privacy policy.");
      return;
    }
    if (password !== String(form.get("confirm") ?? "")) {
      setError("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    setError("");
    const { data, error } = await authClient.signUp.email({ name, email, password, callbackURL: next, termsVersion: TERMS_VERSION });
    setBusy(false);
    if (error) {
      setError(error.message ?? "Could not create the account. Please try again.");
      return;
    }
    // In test mode without email the account is signed in straight away.
    if (data?.token) {
      router.replace(next);
      router.refresh();
      return;
    }
    router.push(`/check-email?email=${encodeURIComponent(email)}`);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate={false}>
      <Field label="Your name" name="name" id="name" required maxLength={60} autoComplete="name" />
      <Field label="Email" name="email" id="email" type="email" required autoComplete="email" />
      <Field
        label="Password"
        name="password"
        id="password"
        type="password"
        required
        minLength={10}
        maxLength={128}
        autoComplete="new-password"
        hint="At least 10 characters. A short sentence is easy to remember."
      />
      <Field label="Password again" name="confirm" id="confirm" type="password" required minLength={10} autoComplete="new-password" />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" value="yes" required className="mt-0.5 h-6 w-6 shrink-0 accent-deep" />
        <span>
          I am 18 or over and I agree to the{" "}
          <Link href="/terms" target="_blank" className="font-semibold underline">
            terms of use
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="font-semibold underline">
            privacy policy
          </Link>
          .
        </span>
      </label>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? "Creating…" : "Create account"}
      </Button>
    </form>
  );
}
