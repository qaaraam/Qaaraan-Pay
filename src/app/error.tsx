"use client";
import { useT } from "@/i18n/client";

/** Shown when a page fails on the server. The code matches the line in the server log. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <div className="mx-auto grid max-w-md gap-3 p-6 text-center">
      <h1 className="text-xl font-bold">{t("error.title")}</h1>
      <p className="text-mute">
        {t("error.text")} <span className="font-mono">{error.digest ?? "-"}</span>
      </p>
      <button type="button" onClick={() => reset()} className="min-h-12 rounded-full bg-brand px-6 font-bold text-white">
        {t("error.retry")}
      </button>
    </div>
  );
}
