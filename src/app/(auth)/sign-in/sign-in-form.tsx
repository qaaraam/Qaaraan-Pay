"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const t = useT();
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
        setError(t("signIn.errConfirm"));
      } else if (error.status === 403) {
        setError(t.lang === "en" && error.message ? error.message : t("signIn.errBlocked"));
      } else if (error.status === 429) {
        setError(t("signIn.errTooMany"));
      } else {
        setError(t("signIn.errWrong"));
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
      <Field label={t("common.email")} name="email" id="email" type="email" required autoComplete="email" />
      <Field label={t("common.password")} name="password" id="password" type="password" required autoComplete="current-password" />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? t("signIn.busy") : t("common.signIn")}
      </Button>
      <Link href="/forgot-password" className="text-center font-semibold text-deep underline">
        {t("signIn.forgot")}
      </Link>
    </form>
  );
}
