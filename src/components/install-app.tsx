"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { PicAdd, PicAddToHome, PicAddressBar, PicShare } from "@/components/install-pictures";
import { Sheet } from "@/components/sheet";
import { useT } from "@/i18n/client";

/**
 * Qaaraan Pay as an app on the phone's home screen (a progressive web app).
 * Android (Chrome and others): the browser offers its own Install box, opened from our button.
 * iPhone and iPad: there is no Install button, so a short guide shows the three taps in Safari.
 * Nothing shows on computers, or when the app is already open from the home screen.
 */

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

const HIDE_KEY = "qp_app_banner_hidden";
const HIDE_DAYS = 30;

type Platform = "ios" | "android" | "other";

function detect(): { platform: Platform; standalone: boolean; touch: boolean } {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return { platform: ios ? "ios" : /Android/.test(ua) ? "android" : "other", standalone, touch };
}

function useCanPrompt() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => deferred !== null,
    () => false,
  );
}

// Read once in the browser (the phone does not change while the page is open); null on the server.
let cached: (ReturnType<typeof detect> & { hidden: boolean }) | null = null;
function readDevice() {
  if (!cached) cached = { ...detect(), hidden: Date.now() < Number(localStorage.getItem(HIDE_KEY) ?? 0) };
  return cached;
}

function useDevice() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    readDevice,
    () => null,
  );
}

async function promptInstall() {
  if (!deferred) return;
  const p = deferred;
  deferred = null;
  notify();
  await p.prompt();
  await p.userChoice.catch(() => undefined);
}

function Steps({ platform, onClose }: { platform: Platform; onClose: () => void }) {
  const t = useT();
  const ios = platform === "ios";
  const steps: [string, React.ReactNode][] = ios
    ? [
        [t("app.ios1"), <PicAddressBar key="1" />],
        [t("app.ios2"), <PicShare key="2" />],
        [t("app.ios3"), <PicAddToHome key="3" />],
        [t("app.ios4"), <PicAdd key="4" />],
        [t("app.ios5"), null],
      ]
    : [
        [t("app.android1"), null],
        [t("app.android2"), null],
      ];
  return (
    <Sheet title={t("app.howTitle")} onClose={onClose}>
      <div className="max-h-[65vh] overflow-y-auto">
        {ios && <p className="mb-2 rounded-2xl bg-lime px-3 py-2 text-sm font-semibold text-deep">{t("app.iosIntro")}</p>}
        <ol className="grid gap-3 pb-2">
          {steps.map(([text, pic], i) => (
            <li key={i} className="rounded-2xl bg-soft p-3 text-sm text-ink">
              <div className="flex items-start gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                <span className="pt-0.5">{text}</span>
              </div>
              {pic}
            </li>
          ))}
        </ol>
      </div>
      <p className="text-xs text-mute">{t("app.phoneWords")}</p>
      <button type="button" onClick={onClose} className="min-h-12 rounded-full bg-deep px-5 font-semibold text-white">
        {t("app.gotIt")}
      </button>
    </Sheet>
  );
}

/** The small bar at the top of each page on a phone, until the app is added or the person says not now. */
export function InstallBanner() {
  const t = useT();
  const device = useDevice();
  const canPrompt = useCanPrompt();
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  if (!device || device.standalone || device.hidden) return null;
  const show = device.platform === "ios" || canPrompt;
  if (!show || !device.touch) return null;

  const notNow = () => {
    localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 24 * 60 * 60 * 1000));
    cached = { ...readDevice(), hidden: true };
    notify();
  };

  return (
    <div className="flex items-center gap-2.5 border-b border-line bg-soft py-2 pr-3 pl-1.5 text-ink" role="region" aria-label={t("app.bannerTitle")}>
      <button type="button" onClick={notNow} aria-label={t("app.notNow")} title={t("app.notNow")} className="grid size-8 shrink-0 place-items-center rounded-full text-mute hover:bg-white">
        <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-none stroke-current stroke-[2.2]" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed icon */}
      <img src="/icons/icon-192.png" alt="" className="size-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-bold text-deep">{t("app.bannerTitleShort")}</p>
        <p className="text-xs text-mute">{t("app.bannerText")}</p>
      </div>
      <button
        type="button"
        onClick={() => (device.platform === "ios" ? setGuide(true) : promptInstall())}
        className="min-h-10 shrink-0 rounded-full bg-brand px-3.5 text-sm font-semibold text-white"
      >
        {device.platform === "ios" ? t("app.howTo") : t("app.install")}
      </button>
      {guide && <Steps platform="ios" onClose={() => setGuide(false)} />}
    </div>
  );
}

/** "Get the app" on the Account page, for anyone who said not now to the banner. Phones only. */
export function GetAppCard() {
  const t = useT();
  const device = useDevice();
  const canPrompt = useCanPrompt();
  const [guide, setGuide] = useState(false);
  if (!device || device.standalone || !device.touch) return null;

  return (
    <section className="flex items-center gap-4 rounded-3xl border border-line bg-white p-4 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed icon */}
      <img src="/icons/icon-192.png" alt="" className="size-12 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <h2 className="font-extrabold text-deep">{t("app.bannerTitle")}</h2>
        <p className="text-sm text-mute">{t("app.bannerText")}</p>
      </div>
      <button
        type="button"
        onClick={() => (canPrompt ? promptInstall() : setGuide(true))}
        className="min-h-11 shrink-0 rounded-full bg-brand px-4 text-sm font-semibold text-white"
      >
        {canPrompt ? t("app.install") : t("app.howTo")}
      </button>
      {guide && <Steps platform={device.platform === "ios" ? "ios" : "android"} onClose={() => setGuide(false)} />}
    </section>
  );
}
