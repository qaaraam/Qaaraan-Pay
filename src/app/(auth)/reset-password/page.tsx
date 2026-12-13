"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "This link has expired or was already used. Ask for a new one." : "");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("password") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setError("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword, token });
    setBusy(false);
    if (error) {
      setError(error.message ?? "This link has expired or was already used. Ask for a new one.");
      return;
    }
    setDone(true);
  }

  if (done)
    return (
      <Alert tone="good">
        Your password is changed and you are signed out everywhere.{" "}
        <Link href="/sign-in" className="font-semibold underline">
          Sign in
        </Link>
      </Alert>
    );

  if (!token)
    return (
      <Alert>
        This link is not complete.{" "}
        <Link href="/forgot-password" className="font-semibold underline">
          Ask for a new one
        </Link>
      </Alert>
    );

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <Field label="New password" name="password" id="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" hint="At least 10 characters." />
      <Field label="New password again" name="confirm" id="confirm" type="password" required minLength={10} autoComplete="new-password" />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Choose a new password">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
