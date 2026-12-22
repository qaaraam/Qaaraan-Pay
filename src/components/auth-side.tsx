"use client";
import { useT } from "@/i18n/client";

/** The left half of the sign-in and sign-up screens on computers: how a group works, in three steps. */
export function AuthSide() {
  const t = useT();
  const steps = [
    ["home.step1Title", "home.step1Text"],
    ["home.step2Title", "home.step2Text"],
    ["home.step3Title", "home.step3Text"],
  ] as const;
  return (
    <div className="my-10 max-w-md">
      <p className="font-display text-4xl leading-tight">{t("home.title")}</p>
      <ol className="mt-10 grid gap-6">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-lime/50 font-bold text-lime">{i + 1}</span>
            <div>
              <p className="font-bold">{t(title).replace(/^\d+\.\s*/, "")}</p>
              <p className="mt-1 text-sm text-white/70">{t(text)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
