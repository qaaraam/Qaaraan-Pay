"use client";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

type Setup = { qr: string; secret: string; backupCodes: string[] };

export function TwoStep({ enabled }: { enabled: boolean }) {
  const router = useRouter();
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
      setError(error?.status === 401 || error?.status === 400 ? "That password is not right." : "Could not start. Try again.");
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
      setError("That code did not work. Check the time on your phone and try the newest code.");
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
      setError("That password is not right.");
      return;
    }
    router.refresh();
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line p-6">
      <div>
        <h2 className="text-2xl font-bold">Two-step login</h2>
        <p className="mt-1 text-mute">
          After your password, you type a 6-digit code from an authenticator app, such as Google Authenticator or Microsoft
          Authenticator.
        </p>
      </div>

      {enabled && !setup && (
        <>
          <Alert tone="good">Two-step login is on.</Alert>
          <form onSubmit={turnOff} className="grid max-w-sm gap-3">
            <Field label="Password, to switch it off" name="password" id="off-password" type="password" required autoComplete="current-password" />
            <Button type="submit" variant="plain" disabled={busy}>
              Switch off two-step login
            </Button>
          </form>
        </>
      )}

      {!enabled && !setup && (
        <form onSubmit={start} className="grid max-w-sm gap-3">
          <Field label="Your password" name="password" id="on-password" type="password" required autoComplete="current-password" />
          <Button type="submit" disabled={busy}>
            {busy ? "Starting…" : "Switch on two-step login"}
          </Button>
        </form>
      )}

      {setup && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="grid gap-3">
            <p>
              <b>1.</b> Scan this with your authenticator app.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-lg border border-line" />
            <p className="text-sm text-mute">
              Can&apos;t scan? Type this key instead: <code className="break-all font-semibold text-ink">{setup.secret}</code>
            </p>
          </div>
          <div className="grid content-start gap-3">
            <p>
              <b>2.</b> Save these backup codes somewhere safe. Each works once if you lose your phone. They are shown only now.
            </p>
            <ul className="grid grid-cols-2 gap-2 rounded-lg bg-soft p-4 font-mono">
              {setup.backupCodes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
            <label className="flex items-center gap-3">
              <input type="checkbox" className="h-6 w-6 accent-deep" checked={savedCodes} onChange={(e) => setSavedCodes(e.target.checked)} />
              I have saved my backup codes
            </label>
            <form onSubmit={confirm} className="grid gap-3">
              <p>
                <b>3.</b> Type the code the app shows now.
              </p>
              <Field label="6-digit code" name="code" id="setup-code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" />
              <Button type="submit" disabled={busy || !savedCodes}>
                {busy ? "Checking…" : "Switch on"}
              </Button>
            </form>
          </div>
        </div>
      )}

      {error && <Alert>{error}</Alert>}
    </section>
  );
}
