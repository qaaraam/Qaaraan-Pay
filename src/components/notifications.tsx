"use client";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { removePushAction, savePushAction } from "@/app/account/push-actions";

/**
 * Turn notifications on or off for this phone. Shown only when the server has notification keys.
 * On iPhone, Apple allows notifications only in the app added to the home screen (iOS 16.4 or later),
 * so in Safari it says to add the app first. `compact` is the slim reminder on the group's Home,
 * shown only while notifications are off and the phone could have them; × hides it for 30 days.
 */
type State = "checking" | "unsupported" | "addFirst" | "blocked" | "off" | "on";
const HIDE_KEY = "qp_notify_banner_hidden";

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function look(): Promise<State> {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return ios && !standalone ? "addFirst" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.register("/sw.js");
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

export function NotificationsCard({ publicKey, compact = false }: { publicKey: string | null; compact?: boolean }) {
  const t = useT();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let live = true;
    look()
      .catch((): State => "unsupported")
      .then((s) => {
        if (!live) return;
        setState(s);
        setHidden(Date.now() < Number(localStorage.getItem(HIDE_KEY) ?? 0));
      });
    return () => {
      live = false;
    };
  }, []);

  if (!publicKey || state === "checking") return null;
  if (compact && (state !== "off" || hidden)) return null;
  if (!compact && state === "unsupported") return null;

  async function turnOn() {
    setBusy(true);
    setFailed(false);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) }));
      const saved = await savePushAction(sub.toJSON());
      if (!saved.ok) throw new Error("not saved");
      setState("on");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setFailed(false);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const button = (on: boolean) => (
    <button
      type="button"
      disabled={busy}
      onClick={on ? turnOn : turnOff}
      className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold disabled:opacity-50 ${on ? "bg-brand text-white" : "border border-line bg-white text-deep"}`}
    >
      {on ? t("notify.on") : t("notify.off")}
    </button>
  );

  if (compact)
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-soft px-3 py-2">
        <BellIcon />
        <p className="min-w-0 flex-1 text-sm font-semibold text-deep">{t("notify.banner")}</p>
        {button(true)}
        <button
          type="button"
          aria-label={t("app.notNow")}
          onClick={() => {
            localStorage.setItem(HIDE_KEY, String(Date.now() + 30 * 24 * 3600_000));
            setHidden(true);
          }}
          className="grid size-9 shrink-0 place-items-center rounded-full text-mute"
        >
          ×
        </button>
      </div>
    );

  return (
    <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center gap-4">
        <BellIcon />
        <div className="min-w-0 flex-1">
          <h2 className="font-extrabold text-deep">{t("notify.title")}</h2>
          <p className="text-sm text-mute">{t("notify.text")}</p>
        </div>
        {state === "off" && button(true)}
        {state === "on" && button(false)}
      </div>
      {state === "on" && <p className="text-sm font-semibold text-good">{t("notify.isOn")}</p>}
      {state === "blocked" && <p className="text-sm text-bad">{t("notify.blocked")}</p>}
      {state === "addFirst" && <p className="text-sm text-deep">{t("notify.addFirst")}</p>}
      {failed && <p className="text-sm text-bad">{t("notify.failed")}</p>}
    </section>
  );
}

function BellIcon() {
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-soft text-brand">
      <svg viewBox="0 0 24 24" aria-hidden className="size-6 fill-none stroke-current stroke-[1.8]" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />
      </svg>
    </span>
  );
}
