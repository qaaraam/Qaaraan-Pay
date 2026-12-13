"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

export default function TwoStepPage() {
  const router = useRouter();
  const t = useT();
  const [useBackup, setUseBackup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setBusy(true);
    setError("");
    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error) {
      setError(error.status === 429 ? t("code.errTooMany") : t("code.errWrong"));
      return;
    }
    const saved = sessionStorage.getItem("qp-next") ?? "";
    sessionStorage.removeItem("qp-next");
    router.replace(saved.startsWith("/") && !saved.startsWith("//") && !saved.startsWith("/\\") ? saved : "/account");
    router.refresh();
  }

  return (
    <AuthShell title={t("code.title")}>
      <form onSubmit={onSubmit} className="grid gap-5">
        <p className="text-mute">{useBackup ? t("code.backupHelp") : t("code.appHelp")}</p>
        <Field
          key={useBackup ? "backup" : "totp"}
          label={useBackup ? t("code.backupLabel") : t("code.appLabel")}
          name="code"
          id="code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode={useBackup ? "text" : "numeric"}
          pattern={useBackup ? undefined : "[0-9 ]{6,7}"}
        />
        {error && <Alert>{error}</Alert>}
        <Button type="submit" disabled={busy}>
          {busy ? t("code.busy") : t("code.continue")}
        </Button>
        <Button type="button" variant="plain" onClick={() => setUseBackup(!useBackup)}>
          {useBackup ? t("code.useApp") : t("code.useBackup")}
        </Button>
      </form>
    </AuthShell>
  );
}
