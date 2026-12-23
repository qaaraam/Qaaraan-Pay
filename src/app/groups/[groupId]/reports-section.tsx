import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { reports, type Report } from "@/lib/report";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { ShareReport } from "../share-report";

/** PDF reports to open or share: one for each bank statement, and one for each calendar month. */
export async function ReportsSection({ loaded }: { loaded: LoadedGroup }) {
  const t = await getT();
  const { statements, months } = await reports(loaded);
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const monthName = (d: Date) => new Intl.DateTimeFormat(t.lang === "so" ? "so" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  const title = (r: Report) => (r.kind === "month" ? monthName(r.from) : t("stmt.period", { from: day(r.from), to: day(r.to) }));

  const list = (heading: string, items: Report[]) =>
    items.length > 0 && (
      <section className="grid gap-2">
        <h3 className="font-extrabold text-deep">{heading}</h3>
        <ul className="grid gap-2">
          {items.map((r) => (
            <li key={r.period} className="grid gap-3 rounded-2xl border border-line bg-white p-3 shadow-sm">
              <div>
                <p className="font-bold text-deep">{title(r)}</p>
                <p className="text-sm text-mute">
                  {t("money.in")} <span className="font-bold text-good">{formatPounds(r.totalIn)}</span> · {t("money.out")}{" "}
                  <span className="font-bold text-bad">{formatPounds(r.totalOut)}</span>
                </p>
              </div>
              <ShareReport href={`/groups/${loaded.group.id}/report/${r.period}`} name={`report-${r.to.toISOString().slice(0, 10)}.pdf`} label={title(r)} />
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <section className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="text-lg font-extrabold text-deep">{t("report.title")}</h2>
        <p className="text-sm text-mute">{t("report.text")}</p>
      </div>
      {statements.length + months.length === 0 && <p className="text-mute">{t("money.empty")}</p>}
      {list(t("report.byStatement"), statements)}
      {list(t("report.byMonth"), months)}
    </section>
  );
}
