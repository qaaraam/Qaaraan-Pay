import { formatPounds } from "@/lib/groups";
import type { FeeMonth } from "@/lib/staff-money";

const SERIES = [
  { key: "monthlyPence", name: "£1 a month", color: "bg-brand" },
  { key: "groupPence", name: "£10 group fees", color: "bg-[#d97706]" },
] as const;

/** A round number just above the tallest month, so the lines are easy to read. */
function top(pence: number) {
  const steps = [1000, 2000, 5000];
  for (let size = 1; ; size *= 10) for (const s of steps) if (s * size >= pence) return s * size;
}

/** What Qaaraan Pay was paid each month, stacked. Hover, tap or tab to a month for its numbers; the table has them all. */
export function FeeChart({ months }: { months: FeeMonth[] }) {
  const max = top(Math.max(...months.map((m) => m.groupPence + m.monthlyPence)));
  return (
    <div className="grid gap-3">
      <ul className="flex flex-wrap gap-4 text-sm text-mute">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2"><span className={`size-3 rounded-sm ${s.color}`} />{s.name}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <div aria-hidden className="flex h-44 flex-col justify-between text-end text-xs text-mute sm:h-56">
          {[max, max / 2, 0].map((v) => <span key={v} className="-my-2">£{v / 100}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-44 flex-col justify-between sm:h-56">
            {[0, 1, 2].map((i) => <span key={i} className="border-t border-line" />)}
          </div>
          <ol className="relative flex">
            {months.map((m, i) => {
              const total = m.groupPence + m.monthlyPence;
              const parts = SERIES.filter((s) => m[s.key] > 0);
              return (
                <li key={m.key} tabIndex={0} aria-label={`${m.label} ${m.year}: ${formatPounds(total)}`} className="group relative min-w-0 flex-1 rounded outline-offset-0 hover:bg-soft/70">
                  <div className="flex h-44 flex-col-reverse items-center gap-0.5 sm:h-56">
                    {parts.map((s, n) => (
                      <span key={s.key} className={`w-3/5 max-w-8 ${s.color} ${n === parts.length - 1 ? "rounded-t" : ""}`} style={{ height: `${(m[s.key] / max) * 100}%` }} />
                    ))}
                  </div>
                  <span className={`mt-1 block text-center text-xs text-mute ${i % 2 === months.length % 2 ? "max-sm:invisible" : ""}`}>{m.label}</span>
                  <span role="presentation" className={`pointer-events-none absolute top-0 z-10 hidden w-max rounded-lg bg-ink px-3 py-2 text-sm text-white group-hover:block group-focus:block ${i < months.length / 2 ? "start-1/2" : "end-1/2"}`}>
                    <b className="block">{m.label} {m.year}: {formatPounds(total)}</b>
                    {SERIES.map((s) => <span key={s.key} className="block">{s.name}: {formatPounds(m[s.key])}</span>)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand">Show as a table</summary>
        <table className="w-full text-start">
          <thead><tr className="border-b border-line text-sm text-mute"><th className="py-2 text-start">Month</th><th className="text-end">£1 a month</th><th className="text-end">£10 fees</th><th className="text-end">Total</th></tr></thead>
          <tbody>
            {months.toReversed().map((m) => (
              <tr key={m.key} className="border-b border-line tabular-nums">
                <td className="py-2">{m.label} {m.year}</td><td className="text-end">{formatPounds(m.monthlyPence)}</td><td className="text-end">{formatPounds(m.groupPence)}</td><td className="text-end font-bold">{formatPounds(m.groupPence + m.monthlyPence)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
