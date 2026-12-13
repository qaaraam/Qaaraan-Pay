import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, somaliOn } from "./config";
import { en, type Dict, type Key } from "./en";
import { fmt, type Lang } from "./format";
import { translateMessage } from "./server-messages";
import { so } from "./so";

export async function getLang(): Promise<Lang> {
  if (!somaliOn()) return "en";
  return (await cookies()).get(LANG_COOKIE)?.value === "so" ? "so" : "en";
}

export function dictFor(lang: Lang): Dict {
  return lang === "so" ? so : en;
}

export type T = (key: Key, vars?: Record<string, string | number>) => string;

export async function getT(): Promise<T & { lang: Lang; msg: (english: string) => string }> {
  const lang = await getLang();
  const dict = dictFor(lang);
  const t = ((key: Key, vars?: Record<string, string | number>) => fmt(dict[key], vars)) as T & {
    lang: Lang;
    msg: (english: string) => string;
  };
  t.lang = lang;
  t.msg = (english: string) => translateMessage(english, lang);
  return t;
}
