import { formatPounds } from "@/lib/groups";
import type { Month } from "@/lib/monthly";
import { getT } from "@/i18n/server";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));

/**
 * Two small charts over the same months: money in and out as bars, and the balance as candles
 * (from the start of the month to its end, green when it rose, red when it fell).
 */
export async function MoneyChart({ months, empty }: { months: Month[]; empty: boolean }) {
  const t = await getT();
  if (empty) {
    return (
      <section className="grid gap-1 rounded-3xl border border-line bg-white p-4 shadow-sm">
        <h2 className="text-base font-bold">{t("dash.chart")}</h2>
        <p className="text-sm text-mute">{t("dash.chartEmpty")}</p>
      </section>
    );
  }
  const locale = t.lang === "so" ? "so" : "en-GB";
  const name = (key: string) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

  const tallest = Math.max(1, ...months.flatMap((m) => [m.in, m.out]));
  const levels = months.flatMap((m) => [m.start, m.end]);
  const top = Math.max(0, ...levels);
  const bottom = Math.min(0, ...levels);
  const range = top - bottom || 1;
  const bar = (v: number) => `${v ? Math.max(3, (v / tallest) * 100) : 0}%`;

  return (
    <section className="grid gap-4 rounded-3xl border border-line bg-white p-4 shadow-sm">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">{t("dash.chart")}</h2>
          <ul className="flex gap-3 text-xs text-mute">
            <li className="flex items-center gap-1"><span aria-hidden className="size-2.5 rounded-sm bg-[#2456e6]" />{t("money.in")}</li>
            <li className="flex items-center gap-1"><span aria-hidden className="size-2.5 rounded-sm bg-[#d97706]" />{t("money.out")}</li>
          </ul>
        </div>
        <div aria-hidden className="flex h-28 gap-2 border-b border-line">
          {months.map((m) => (
            <div key={m.key} title={`${name(m.key)}: ${t("money.in")} ${formatPounds(m.in)}, ${t("money.out")} ${formatPounds(m.out)}`} className="flex flex-1 items-end justify-center gap-0.5">
              <span className="w-full max-w-3 rounded-t bg-[#2456e6]" style={{ height: bar(m.in) }} />
              <span className="w-full max-w-3 rounded-t bg-[#d97706]" style={{ height: bar(m.out) }} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <h2 className="text-base font-bold">{t("dash.balanceTrend")}</h2>
        <div aria-hidden className="flex h-24 gap-2">
          {months.map((m) => {
            const high = Math.max(m.start, m.end);
            const low = Math.min(m.start, m.end);
            return (
              <div key={m.key} title={`${name(m.key)}: ${signed(m.start)} → ${signed(m.end)}`} className="relative flex-1">
                <span
                  className={`absolute left-1/2 w-4 -translate-x-1/2 rounded-sm ${m.end > m.start ? "bg-good" : m.end < m.start ? "bg-bad" : "bg-mute/50"}`}
                  style={{ bottom: `${((low - bottom) / range) * 100}%`, height: `max(3px, ${((high - low) / range) * 100}%)` }}
                />
              </div>
            );
          })}
        </div>
        <div aria-hidden className="flex gap-2 text-center text-xs text-mute">
          {months.map((m) => (
            <span key={m.key} className="flex-1">
              {name(m.key)}
              {/* The arrow says rise or fall without needing the colour. */}
              <span className={`block font-bold ${m.end > m.start ? "text-good" : m.end < m.start ? "text-bad" : ""}`}>{m.end > m.start ? "▲" : m.end < m.start ? "▼" : "–"}</span>
            </span>
          ))}
        </div>
      </div>

      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold underline">{t("dash.showFigures")}</summary>
        <table className="w-full text-right text-xs">
          <thead className="text-mute">
            <tr>
              <th className="py-1 text-left font-semibold">{t("dash.month")}</th>
              <th className="font-semibold">{t("money.in")}</th>
              <th className="font-semibold">{t("money.out")}</th>
              <th className="font-semibold">{t("dash.balanceTrend")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {months.map((m) => (
              <tr key={m.key}>
                <th scope="row" className="py-1 text-left font-semibold">{name(m.key)}</th>
                <td>{formatPounds(m.in)}</td>
                <td>{formatPounds(m.out)}</td>
                <td className="font-bold">{signed(m.end)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
