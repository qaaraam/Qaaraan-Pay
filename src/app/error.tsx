"use client";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { useT } from "@/i18n/client";

/** Shown when a page fails on the server. The code matches the line in the server log. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  const router = useRouter();
  // reset() alone only draws the page again in the browser. A server error needs the server asked again too.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <div className="mx-auto grid max-w-md gap-3 p-6 text-center">
      <h1 className="text-xl font-bold">{t("error.title")}</h1>
      <p className="text-mute">
        {t("error.text")} <span className="font-mono">{error.digest ?? "-"}</span>
      </p>
      <button type="button" onClick={retry} className="min-h-12 rounded-full bg-brand px-6 font-bold text-white">
        {t("error.retry")}
      </button>
      {/* A full page load on purpose: it leaves the broken page behind. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="font-semibold underline">
        Qaaraan Pay
      </a>
    </div>
  );
}
