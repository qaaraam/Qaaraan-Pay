"use client";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function ChangePassword() {
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const newPassword = String(form.get("new") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setMessage({ tone: "bad", text: "The two new passwords are not the same." });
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
      setMessage({ tone: "bad", text: error.message ?? "Could not change the password." });
      return;
    }
    formEl.reset();
    setMessage({ tone: "good", text: "Password changed. Other devices are signed out." });
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line p-6">
      <h2 className="text-2xl font-bold">Change password</h2>
      <form onSubmit={onSubmit} className="grid max-w-sm gap-3">
        <Field label="Current password" name="current" id="current" type="password" required autoComplete="current-password" />
        <Field label="New password" name="new" id="new" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
        <Field label="New password again" name="confirm" id="confirm-new" type="password" required minLength={10} autoComplete="new-password" />
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Change password"}
        </Button>
      </form>
    </section>
  );
}
