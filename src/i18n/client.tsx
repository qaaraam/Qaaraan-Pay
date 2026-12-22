"use client";
import { createContext, useContext } from "react";
import type { Dict, Key } from "./en";
import { fmt, type Lang } from "./format";

const LangContext = createContext<{ lang: Lang; dict: Dict; somali: boolean } | null>(null);

export function LangProvider({ lang, dict, somali, children }: { lang: Lang; dict: Dict; somali: boolean; children: React.ReactNode }) {
  return <LangContext.Provider value={{ lang, dict, somali }}>{children}</LangContext.Provider>;
}

/** Whether the language button should show at all. */
export function useSomaliOn() {
  return useContext(LangContext)?.somali ?? false;
}

export function useT() {
  const value = useContext(LangContext);
  if (!value) throw new Error("useT needs LangProvider in the root layout.");
  const t = (key: Key, vars?: Record<string, string | number>) => fmt(value.dict[key], vars);
  return Object.assign(t, { lang: value.lang });
}
