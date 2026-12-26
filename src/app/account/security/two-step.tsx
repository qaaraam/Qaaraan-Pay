"use client";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

type Setup = { qr: string; secret: string; backupCodes: string[] };

/** True once exactly 6 numbers are typed (spaces are ignored). */
const sixDigits = (value: string) => /^\d{6}$/.test(value.replace(/\s+/g, ""));


export function TwoStep({ enabled, email, isOdayga, next }: { enabled: boolean; email: string; isOdayga: boolean; next: string }) {
  const router = useRouter();
  const t = useT();
  const [setup, setSetup] = useState<Setup | null>(null);
  // "choose": email codes (easiest) first; "app": the authenticator app; "emailSent": waiting for the email code.
  const [way, setWay] = useState<"choose" | "app" | "emailSent">("choose");
  const [note, setNote] = useState("");
  // Switch on stays off until all 6 numbers are typed.
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedCodes, setSavedCodes] = useState(false);

  function done() {
    setSetup(null);
    setWay("choose");
    if (next) router.replace(next);
    router.refresh();
  }

  // Email codes: send one, and two-step login is on once that code is typed back.
  async function sendEmailCode(again: boolean) {
    setBusy(true);
    setError("");
    setNote("");
    const { error } = await authClient.twoFactor.sendOtp({});
    setBusy(false);
    if (error) {
      setError(error.status === 429 ? t("code.errTooMany") : t("code.errSend"));
      return;
    }
    setWay("emailSent");
    if (again) setNote(t("code.sent"));
  }

  async function confirmEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setBusy(true);
    setError("");
    setNote("");
    const { error } = await authClient.twoFactor.verifyOtp({ code });
    setBusy(false);
    if (error) {
      setError(error.status === 429 ? t("code.errTooMany") : t("code.errWrong"));
      return;
    }
    done();
  }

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
    done();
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
    <section className="grid gap-4 rounded-3xl border border-line p-6">
      <div>
        <h2 className="text-xl font-bold">{t("twoStep.title")}</h2>
        <p className="mt-1 text-mute">{t("twoStep.text")}</p>
      </div>

      {enabled && !setup && (
        <>
          <Alert tone="good">{t("twoStep.isOn")}</Alert>
          {isOdayga && <p className="text-sm text-mute">{t("twoStep.odaygaOff")}</p>}
          <form onSubmit={turnOff} className="grid max-w-sm gap-3">
            <Field label={t("twoStep.offPassword")} name="password" id="off-password" type="password" required autoComplete="current-password" />
            <Button type="submit" variant="plain" disabled={busy}>
              {t("twoStep.turnOff")}
            </Button>
          </form>
        </>
      )}

      {!enabled && !setup && isOdayga && <Alert tone="info">{t("twoStep.odaygaNote")}</Alert>}

      {!enabled && !setup && way === "choose" && (
        <div className="grid max-w-sm gap-3">
          <Button type="button" disabled={busy} onClick={() => void sendEmailCode(false)}>
            {busy ? t("code.sending") : t("twoStep.chooseEmail")}
          </Button>
          <Button type="button" variant="plain" onClick={() => { setError(""); setWay("app"); }}>
            {t("twoStep.chooseApp")}
          </Button>
        </div>
      )}

      {!enabled && !setup && way === "emailSent" && (
        <form onSubmit={confirmEmail} className="grid max-w-sm gap-3">
          <p>{t("twoStep.emailSent", { email })}</p>
          <Field label={t("code.appLabel")} name="code" id="email-code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <Button type="submit" disabled={busy || !sixDigits(typed)}>
            {busy ? t("code.busy") : t("twoStep.switchOn")}
          </Button>
          <Button type="button" variant="plain" disabled={busy} onClick={() => void sendEmailCode(true)}>
            {t("code.sendAgain")}
          </Button>
        </form>
      )}

      {!enabled && !setup && way === "app" && (
        <form onSubmit={start} className="grid max-w-sm gap-3">
          <Field label={t("common.yourPassword")} name="password" id="on-password" type="password" required autoComplete="current-password" />
          <Button type="submit" disabled={busy}>
            {busy ? t("twoStep.starting") : t("twoStep.turnOn")}
          </Button>
          <Button type="button" variant="plain" onClick={() => { setError(""); setWay("choose"); }}>
            {t("twoStep.useEmail")}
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
              <Field label={t("code.appLabel")} name="code" id="setup-code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} value={typed} onChange={(e) => setTyped(e.target.value)} />
              <Button type="submit" disabled={busy || !savedCodes || !sixDigits(typed)}>
                {busy ? t("code.busy") : t("twoStep.switchOn")}
              </Button>
            </form>
          </div>
        </div>
      )}

      {error && <Alert>{error}</Alert>}
      {note && <Alert tone="good">{note}</Alert>}
    </section>
  );
}
