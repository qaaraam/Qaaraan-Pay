"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

function ResetForm() {
  const params = useSearchParams();
  const t = useT();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? t("reset.expired") : "");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("password") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setError(t("signUp.errSame"));
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword, token });
    setBusy(false);
    if (error) {
      setError(t.lang === "en" && error.message ? error.message : t("reset.expired"));
      return;
    }
    setDone(true);
  }

  if (done)
    return (
      <Alert tone="good">
        {t("reset.done")}{" "}
        <Link href="/sign-in" className="font-semibold underline">
          {t("common.signIn")}
        </Link>
      </Alert>
    );

  if (!token)
    return (
      <Alert>
        {t("reset.incomplete")}{" "}
        <Link href="/forgot-password" className="font-semibold underline">
          {t("reset.askNew")}
        </Link>
      </Alert>
    );

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <Field label={t("reset.new")} name="password" id="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" hint={t("reset.hint")} />
      <Field label={t("reset.newAgain")} name="confirm" id="confirm" type="password" required minLength={10} autoComplete="new-password" />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? t("common.saving") : t("reset.button")}
      </Button>
    </form>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  const t = useT();
  return <AuthShell title={t("reset.title")}>{children}</AuthShell>;
}

export default function ResetPasswordPage() {
  return (
    <Title>
      <Suspense>
        <ResetForm />
      </Suspense>
    </Title>
  );
}
