"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function TwoStepPage() {
  const router = useRouter();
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
      setError(error.status === 429 ? "Too many tries. Wait a few minutes." : "That code did not work. Try again.");
      return;
    }
    const saved = sessionStorage.getItem("qp-next") ?? "";
    sessionStorage.removeItem("qp-next");
    router.replace(saved.startsWith("/") && !saved.startsWith("//") && !saved.startsWith("/\\") ? saved : "/account");
    router.refresh();
  }

  return (
    <AuthShell title="Enter your code">
      <form onSubmit={onSubmit} className="grid gap-5">
        <p className="text-mute">
          {useBackup
            ? "Type one of the backup codes you saved. Each code works once."
            : "Open your authenticator app and type the 6-digit code for Qaaraan Pay."}
        </p>
        <Field
          key={useBackup ? "backup" : "totp"}
          label={useBackup ? "Backup code" : "6-digit code"}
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
          {busy ? "Checking…" : "Continue"}
        </Button>
        <Button type="button" variant="plain" onClick={() => setUseBackup(!useBackup)}>
          {useBackup ? "Use the app code instead" : "Use a backup code"}
        </Button>
      </form>
    </AuthShell>
  );
}
