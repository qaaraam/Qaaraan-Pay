"use client";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

type Setup = { qr: string; secret: string; backupCodes: string[] };

export function TwoStep({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const t = useT();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedCodes, setSavedCodes] = useState(false);

  async function start(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    setError("");
    const { data, error } = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (error || !data || data.method !== "totp") {
      setError(error?.status === 401 || error?.status === 400 ? t("twoStep.errPassword") : t("twoStep.errStart"));
      return;
    }
    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
    setSetup({ qr: await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 }), secret, backupCodes: data.backupCodes });
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setBusy(true);
    setError("");
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error) {
      setError(t("twoStep.errCode"));
      return;
    }
    setSetup(null);
    router.refresh();
  }

  async function turnOff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    setError("");
    const { error } = await authClient.twoFactor.disable({ password });
    setBusy(false);
    if (error) {
      setError(t("twoStep.errPassword"));
      return;
    }
    router.refresh();
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line p-6">
      <div>
        <h2 className="text-2xl font-bold">{t("twoStep.title")}</h2>
        <p className="mt-1 text-mute">{t("twoStep.text")}</p>
      </div>

      {enabled && !setup && (
        <>
          <Alert tone="good">{t("twoStep.isOn")}</Alert>
          <form onSubmit={turnOff} className="grid max-w-sm gap-3">
            <Field label={t("twoStep.offPassword")} name="password" id="off-password" type="password" required autoComplete="current-password" />
            <Button type="submit" variant="plain" disabled={busy}>
              {t("twoStep.turnOff")}
            </Button>
          </form>
        </>
      )}

      {!enabled && !setup && (
        <form onSubmit={start} className="grid max-w-sm gap-3">
          <Field label={t("common.yourPassword")} name="password" id="on-password" type="password" required autoComplete="current-password" />
          <Button type="submit" disabled={busy}>
            {busy ? t("twoStep.starting") : t("twoStep.turnOn")}
          </Button>
        </form>
      )}

      {setup && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="grid gap-3">
            <p>
              <b>1.</b> {t("twoStep.step1")}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt={t("twoStep.qrAlt")} width={220} height={220} className="rounded-lg border border-line" />
            <p className="text-sm text-mute">
              {t("twoStep.cantScan")} <code className="break-all font-semibold text-ink">{setup.secret}</code>
            </p>
          </div>
          <div className="grid content-start gap-3">
            <p>
              <b>2.</b> {t("twoStep.step2")}
            </p>
            <ul className="grid grid-cols-2 gap-2 rounded-lg bg-soft p-4 font-mono">
              {setup.backupCodes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
            <label className="flex items-center gap-3">
              <input type="checkbox" className="h-6 w-6 accent-deep" checked={savedCodes} onChange={(e) => setSavedCodes(e.target.checked)} />
              {t("twoStep.saved")}
            </label>
            <form onSubmit={confirm} className="grid gap-3">
              <p>
                <b>3.</b> {t("twoStep.step3")}
              </p>
              <Field label={t("code.appLabel")} name="code" id="setup-code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" />
              <Button type="submit" disabled={busy || !savedCodes}>
                {busy ? t("code.busy") : t("twoStep.switchOn")}
              </Button>
            </form>
          </div>
        </div>
      )}

      {error && <Alert>{error}</Alert>}
    </section>
  );
}
