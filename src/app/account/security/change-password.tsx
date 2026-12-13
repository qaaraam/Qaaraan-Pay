"use client";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

export function ChangePassword() {
  const t = useT();
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const newPassword = String(form.get("new") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setMessage({ tone: "bad", text: t("pw.errSame") });
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.changePassword({
      currentPassword: String(form.get("current") ?? ""),
      newPassword,
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (error) {
      setMessage({ tone: "bad", text: error.code === "INVALID_PASSWORD" ? t("twoStep.errPassword") : t.lang === "en" && error.message ? error.message : t("pw.errFail") });
      return;
    }
    formEl.reset();
    setMessage({ tone: "good", text: t("pw.done") });
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line p-6">
      <h2 className="text-2xl font-bold">{t("pw.title")}</h2>
      <form onSubmit={onSubmit} className="grid max-w-sm gap-3">
        <Field label={t("pw.current")} name="current" id="current" type="password" required autoComplete="current-password" />
        <Field label={t("reset.new")} name="new" id="new" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
        <Field label={t("reset.newAgain")} name="confirm" id="confirm-new" type="password" required minLength={10} autoComplete="new-password" />
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <Button type="submit" disabled={busy}>
          {busy ? t("common.saving") : t("pw.button")}
        </Button>
      </form>
    </section>
  );
}
