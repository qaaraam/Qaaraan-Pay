"use client";
import { useRef, useState } from "react";
import { useT } from "@/i18n/client";

/** Opens the phone's own share list (WhatsApp, email) with the PDF. Where that is not possible, the PDF is downloaded. */
export function ShareReport({ href, name, label }: { href: string; name: string; label: string }) {
  const t = useT();
  const ready = useRef<File | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "again" | "error">("idle");

  const save = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const share = async () => {
    setState("busy");
    try {
      if (!ready.current) {
        const res = await fetch(href);
        if (!res.ok) throw new Error("report");
        ready.current = new File([await res.blob()], name, { type: "application/pdf" });
      }
      const file = ready.current;
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else save(file);
      ready.current = null; // the next one is made fresh
      setState("idle");
    } catch (e) {
      const why = e instanceof Error ? e.name : "";
      if (why === "AbortError") setState("idle"); // the person closed the share list
      else if (why === "NotAllowedError" && ready.current) setState("again"); // the phone wants a new tap
      else setState("error");
    }
  };

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={share}
          disabled={state === "busy"}
          aria-label={`${t("report.share")}: ${label}`}
          className="min-h-11 flex-1 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {state === "busy" ? t("report.making") : t("report.share")}
        </button>
        <a
          href={href}
          target="_blank"
          rel="noopener"
          aria-label={`${t("report.open")}: ${label}`}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-bold text-deep"
        >
          {t("report.open")}
        </a>
      </div>
      {(state === "again" || state === "error") && (
        <p role="alert" className={`text-sm ${state === "error" ? "text-bad" : ""}`}>
          {t(state === "again" ? "report.again" : "report.error")}
        </p>
      )}
    </div>
  );
}
