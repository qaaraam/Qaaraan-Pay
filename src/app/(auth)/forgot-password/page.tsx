"use client";
import { useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

export default function ForgotPasswordPage() {
  const t = useT();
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
      setError(t("forgot.errTooMany"));
      return;
    }
    // Same answer whether or not the email has an account, so nobody can test addresses.
    setSent(true);
  }

  return (
    <AuthShell title={t("forgot.title")}>
      {sent ? (
        <Alert tone="good">{t("forgot.sent")}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-5">
          <Field label={t("common.email")} name="email" id="email" type="email" required autoComplete="email" />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={busy}>
            {busy ? t("forgot.busy") : t("forgot.button")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
