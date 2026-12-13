"use client";
import { useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    setBusy(true);
    setError("");
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setBusy(false);
    if (error?.status === 429) {
      setError("Too many requests. Wait a few minutes, then try again.");
      return;
    }
    // Same answer whether or not the email has an account, so nobody can test addresses.
    setSent(true);
  }

  return (
    <AuthShell title="Reset your password">
      {sent ? (
        <Alert tone="good">If that email has an account, a reset link is on its way. It works for 30 minutes.</Alert>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-5">
          <Field label="Email" name="email" id="email" type="email" required autoComplete="email" />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
