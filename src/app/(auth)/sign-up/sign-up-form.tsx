"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { TERMS_VERSION } from "@/lib/legal";
import { useT } from "@/i18n/client";
import { rich } from "@/i18n/rich";

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    if (form.get("terms") !== "yes") {
      setError(t("signUp.errAgree"));
      return;
    }
    if (password !== String(form.get("confirm") ?? "")) {
      setError(t("signUp.errSame"));
      return;
    }
    setBusy(true);
    setError("");
    const { data, error } = await authClient.signUp.email({ name, email, password, callbackURL: next, termsVersion: TERMS_VERSION });
    setBusy(false);
    if (error) {
      const code = error.code ?? "";
      if (code.includes("ALREADY_EXISTS")) setError(t("signUp.errExists"));
      else if (code.includes("COMPROMISED")) setError(t("signUp.errLeaked"));
      else if (code.includes("TOO_SHORT")) setError(t("signUp.errShort"));
      else setError(t.lang === "en" && error.message ? error.message : t("signUp.errFail"));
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

  const link = (href: string, text: string) => (
    <Link href={href} target="_blank" className="font-semibold underline">
      {text}
    </Link>
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate={false}>
      <Field label={t("signUp.name")} name="name" id="name" required maxLength={60} autoComplete="name" />
      <Field label={t("common.email")} name="email" id="email" type="email" required autoComplete="email" />
      <Field
        label={t("common.password")}
        name="password"
        id="password"
        type="password"
        required
        minLength={10}
        maxLength={128}
        autoComplete="new-password"
        hint={t("signUp.passwordHint")}
      />
      <Field label={t("signUp.again")} name="confirm" id="confirm" type="password" required minLength={10} autoComplete="new-password" />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" value="yes" required className="mt-0.5 h-6 w-6 shrink-0 accent-deep" />
        <span>{rich(t("signUp.agree"), { terms: link("/terms", t("signUp.terms")), privacy: link("/privacy", t("signUp.privacy")) })}</span>
      </label>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? t("signUp.busy") : t("signUp.button")}
      </Button>
    </form>
  );
}
