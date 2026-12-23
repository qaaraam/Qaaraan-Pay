import { formatPounds, type LoadedGroup } from "@/lib/groups";
import type { groupMoney } from "@/lib/money";
import { bankStatements, statementGaps } from "@/lib/statements";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));

/** Shown to everyone when the bank's balance and the app's lines differ, with the reason where the statements show it. */
export async function BankWarning({ loaded, money }: { loaded: LoadedGroup; money: Awaited<ReturnType<typeof groupMoney>> }) {
  const bank = money.bank;
  if (!bank?.differs) return null;
  const t = await getT();
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const statements = await bankStatements(loaded, money.entries);
  const reasons = [
    ...statements.filter((s) => s.differs).map((s) => t("warn.reading", { from: day(s.from), to: day(s.to) })),
    ...statementGaps(statements).map((g) =>
      t("warn.gap", { end: day(g.end), closing: signed(g.closing), start: day(g.start), opening: signed(g.opening) }),
    ),
  ];
  const next = loaded.me.role === "ODAYGA" ? t("money.disagreeOdayga") : t("money.disagreeMember");
  return (
    <div role="alert" className="grid gap-1 rounded-2xl border-2 border-bad bg-bad-soft p-3 text-sm text-bad">
      <p className="font-bold">{t("money.disagree")}</p>
      <p>
        {t("money.disagreeText", { bank: signed(bank.balance!), date: day(bank.upTo!), app: signed(bank.confirmed) })} {!reasons.length && next}
      </p>
      {reasons.map((r) => (
        <p key={r} className="font-semibold">{r}</p>
      ))}
    </div>
  );
}
