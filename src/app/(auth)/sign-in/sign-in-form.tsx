"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    sessionStorage.setItem("qp-next", next);
    const { data, error } = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim().toLowerCase(),
      password: String(form.get("password") ?? ""),
      callbackURL: next,
    });
    setBusy(false);
    if (error) {
      if (error.status === 403 && error.code === "EMAIL_NOT_VERIFIED") {
        setError("Please confirm your email first. We just sent you a new link.");
      } else if (error.status === 403) {
        setError(error.message ?? "This account cannot sign in.");
      } else if (error.status === 429) {
        setError("Too many tries. Wait a minute, then try again.");
      } else {
        setError("That email and password do not match.");
      }
      return;
    }
    // With two-step login on, the client plugin moves to the code page itself.
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return;
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <Field label="Email" name="email" id="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" id="password" type="password" required autoComplete="current-password" />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
      <Link href="/forgot-password" className="text-center font-semibold text-deep underline">
        Forgot your password?
      </Link>
    </form>
  );
}
