/** Fills {name} placeholders. Dictionary strings are plain text so they can be sent to the browser. */
export function fmt(text: string, vars: Record<string, string | number> = {}) {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => (key in vars ? String(vars[key]) : all));
}

export type Lang = "en" | "so";

const LONDON = "Europe/London";

/** "13 December 2026" / "13 Diseembar 2026". Bank dates are stored at midnight UTC, so they pass tz "UTC". */
export function formatDay(date: Date, lang: Lang, opts: { year?: boolean; tz?: string } = {}) {
  const timeZone = opts.tz ?? LONDON;
  const dayNum = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone }).format(date);
  const month = new Intl.DateTimeFormat(lang === "so" ? "so" : "en-GB", { month: "long", timeZone }).format(date);
  const year = new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone }).format(date);
  return opts.year === false ? `${dayNum} ${month}` : `${dayNum} ${month} ${year}`;
}

/** "13 December, 14:05" in UK time. */
export function formatWhen(date: Date, lang: Lang) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LONDON }).format(date);
  return `${formatDay(date, lang, { year: false })}, ${time}`;
}
