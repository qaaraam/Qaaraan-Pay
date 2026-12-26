"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Alert, AuthShell, Button, Field } from "@/components/ui";
import { authClient, TWO_STEP_METHODS_KEY } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

type Mode = "email" | "app" | "backup";

function hasAppIn(saved: string): boolean {
  try {
    const list = JSON.parse(saved);
    return Array.isArray(list) && list.includes("totp");
  } catch {
    return false;
  }
}

const noSubscribe = () => () => {};

/** True once exactly 6 numbers are typed (spaces are ignored). */
const sixDigits = (value: string) => /^\d{6}$/.test(value.replace(/\s+/g, ""));


export default function TwoStepPage() {
  const router = useRouter();
  const t = useT();
  // Known only in the browser (saved at sign-in), so the first draw on the server waits for it.
  const saved = useSyncExternalStore(noSubscribe, () => sessionStorage.getItem(TWO_STEP_METHODS_KEY) ?? "[]", () => null);
  const hasApp = saved === null ? null : hasAppIn(saved);
  const [chosen, setMode] = useState<Mode | null>(null);
  const mode: Mode = chosen ?? (hasApp ? "app" : "email");
  const [trust, setTrust] = useState(true);
  // Continue stays off until the whole code is typed (Dahir, 26 Dec 2026).
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const sentOnce = useRef(false);

  async function sendCode(again: boolean) {
    setSending(true);
    setError("");
    setNote("");
    const { error } = await authClient.twoFactor.sendOtp({ trustDevice: trust });
    setSending(false);
    if (error) setError(error.status === 429 ? t("code.errTooMany") : t("code.errSend"));
    else if (again) setNote(t("code.sent"));
  }

  // The email code is sent as soon as the email way is shown, once.
  useEffect(() => {
    if (mode === "email" && hasApp !== null && !sentOnce.current) {
      sentOnce.current = true;
      void sendCode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, hasApp]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").replace(/\s+/g, "");
    setBusy(true);
    setError("");
    setNote("");
    const { error } =
      mode === "backup"
        ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice: trust })
        : mode === "app"
          ? await authClient.twoFactor.verifyTotp({ code, trustDevice: trust })
          : await authClient.twoFactor.verifyOtp({ code, trustDevice: trust });
    setBusy(false);
    if (error) {
      setError(error.status === 429 ? t("code.errTooMany") : t("code.errWrong"));
      return;
    }
    sessionStorage.removeItem(TWO_STEP_METHODS_KEY);
    const saved = sessionStorage.getItem("qp-next") ?? "";
    sessionStorage.removeItem("qp-next");
    router.replace(saved.startsWith("/") && !saved.startsWith("//") && !saved.startsWith("/\\") ? saved : "/account");
    router.refresh();
  }

  function switchTo(next: Mode) {
    setTyped("");
    setError("");
    setNote("");
    setMode(next);
  }

  if (hasApp === null) return <AuthShell title={t("code.title")}>{null}</AuthShell>;

  const help = mode === "backup" ? t("code.backupHelp") : mode === "app" ? t("code.appHelp") : t("code.emailHelp");

  return (
    <AuthShell title={t("code.title")}>
      <form onSubmit={onSubmit} className="grid gap-5">
        <p className="text-mute">{help}</p>
        <Field
          key={mode}
          label={mode === "backup" ? t("code.backupLabel") : t("code.appLabel")}
          name="code"
          id="code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode={mode === "backup" ? "text" : "numeric"}
          pattern={mode === "backup" ? undefined : "[0-9 ]{6,7}"}
          maxLength={mode === "backup" ? undefined : 7}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <label className="flex items-start gap-3">
          <input type="checkbox" name="trust" className="mt-0.5 h-6 w-6 shrink-0 accent-deep" checked={trust} onChange={(e) => setTrust(e.target.checked)} />
          <span>
            <span className="font-semibold">{t("code.trust")}</span>
            <span className="block text-sm text-mute">{t("code.trustHelp")}</span>
          </span>
        </label>
        {error && <Alert>{error}</Alert>}
        {note && <Alert tone="good">{note}</Alert>}
        <Button type="submit" disabled={busy || !(mode === "backup" ? typed.trim().length > 0 : sixDigits(typed))}>
          {busy ? t("code.busy") : t("code.continue")}
        </Button>
        {mode === "email" && (
          <Button type="button" variant="plain" disabled={sending} onClick={() => void sendCode(true)}>
            {sending ? t("code.sending") : t("code.sendAgain")}
          </Button>
        )}
        {mode !== "email" && (
          <Button type="button" variant="plain" onClick={() => switchTo("email")}>
            {t("code.useEmail")}
          </Button>
        )}
        {hasApp && mode !== "app" && (
          <Button type="button" variant="plain" onClick={() => switchTo("app")}>
            {t("code.useApp")}
          </Button>
        )}
        {hasApp && mode !== "backup" && (
          <Button type="button" variant="plain" onClick={() => switchTo("backup")}>
            {t("code.useBackup")}
          </Button>
        )}
      </form>
    </AuthShell>
  );
}
