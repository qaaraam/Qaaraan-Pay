"use client";
import { setLangAction } from "@/i18n/actions";
import { useSomaliOn, useT } from "@/i18n/client";

/** One button in the header that changes to the other language. */
export function LangSwitch({ light = false }: { light?: boolean }) {
  const t = useT();
  if (!useSomaliOn()) return null;
  const [code, label] = t.lang === "so" ? ["en", "English"] : ["so", "Soomaali"];
  return (
    <form action={setLangAction}>
      <button
        type="submit"
        name="lang"
        value={code}
        lang={code}
        className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${light ? "border-line text-ink hover:bg-soft" : "border-white/30 text-white hover:bg-white/10"}`}
      >
        {label}
      </button>
    </form>
  );
}
