import Link from "next/link";
import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { entryHistory, groupMoney, listProofs, memberReference } from "@/lib/money";
import { bankStatements, removedStatements } from "@/lib/statements";
import type { Viewer } from "@/lib/dal";
import { formatDay, formatWhen } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { CancelMoneyOut, CorrectEntry, DecideProof, MoneyOutForm, ProofForm, RemoveStatement, UndoProof } from "../money-forms";
import { BankWarning } from "./bank-warning";
import { ShareReport } from "../share-report";
import { StatementUpload } from "../statement-upload";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));

/** Money in minus money out, always with its plus or minus: green when more came in, red when more went out. */
function Difference({ pence }: { pence: number }) {
  return (
    <span className={`font-bold ${pence > 0 ? "text-good" : pence < 0 ? "text-bad" : "text-deep"}`}>
      {pence > 0 ? "+" : ""}
      {signed(pence)}
    </span>
  );
}

export type MoneyView = "proofs" | "upload" | "pay" | "statement" | "out";

export async function MoneySection({ viewer, loaded, view, show }: { viewer: Viewer; loaded: LoadedGroup; view: MoneyView; show?: string }) {
  const t = await getT();
  // Bank and proof dates are stored at midnight UTC.
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const when = (d: Date) => formatWhen(d, t.lang);
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name === "The odayga" ? t("common.theOdayga") : name);
  const field = (f: string) => (f === "amount" ? t("money.fieldAmount") : f === "who paid" ? t("money.fieldWho") : f === "description" ? t("money.fieldDescription") : f);
  const changed = (v: string) => (v === "Not known" ? t("common.notKnown") : who(v));
  const { group, me, members } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const [money, proofs] = await Promise.all([groupMoney(loaded), listProofs(viewer, loaded)]);
  const histories = new Map(
    await Promise.all(money.entries.filter((e) => e.corrections > 0).map(async (e) => [e.id, await entryHistory(loaded, e.id)] as const)),
  );
  const pct = group.goalPence ? Math.max(0, Math.min(100, Math.round((money.balance / group.goalPence) * 100))) : null;
  // The bank's own closing balance when a statement shows one; otherwise what the app has counted.
  const endBalance = money.bank?.balance ?? money.balance;
  const bankDate = money.bank && money.bank.balance !== null ? money.bank.upTo : null;
  const monthOf = (d: Date) => d.toISOString().slice(0, 7);
  const monthName = (d: Date) => new Intl.DateTimeFormat(t.lang === "so" ? "so" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  const waiting = proofs.filter((p) => p.status === "PENDING");
  const decided = proofs.filter((p) => p.status !== "PENDING");

  type Line = Omit<(typeof money.entries)[number], "balanceAfter"> & { balanceAfter: number | null };
  const listOf = (lines: Line[]) => (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {lines.map((e) => (
        <li key={e.id}>
          <details className="px-3 py-2.5">
            <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full font-bold ${e.direction === "IN" ? "bg-lime text-deep" : "bg-bad-soft text-bad"}`}>
                {e.direction === "IN" ? "↓" : "↑"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-bold">{e.who ? who(e.who) : e.description}</span>
                <span className="block truncate text-xs text-mute">
                  {day(e.date)}
                  {e.who && ` · ${e.description}`}
                  {e.corrections > 0 && ` · ${t("money.corrected")}`}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`block text-[0.9375rem] font-bold ${e.direction === "IN" ? "text-good" : "text-bad"}`}>
                  {e.direction === "IN" ? "+" : "−"}
                  {formatPounds(e.amount)}
                </span>
                <span className="block text-xs text-mute">{e.balanceAfter === null ? "" : signed(e.balanceAfter)}</span>
              </span>
            </summary>
            <div className="mt-3 grid gap-2 text-sm">
              <p>
                {e.source === "PROOF" && e.amount === 0 ? t("undo.done") : <>{t(`source.${e.source}`)} · {e.onBankStatement ? t("money.onBank") : t("money.notOnBank")}</>}
              </p>
              {(histories.get(e.id) ?? []).map((h, i) => (
                <p key={i} className="text-mute">
                  {t("money.change", { when: when(h.at), by: who(h.by), field: field(h.field), old: changed(h.old), now: changed(h.now) })}
                </p>
              ))}
              {!e.who && <p className="break-words">{e.description}</p>}
              {isOdayga && e.source === "MANUAL" && !e.onBankStatement && e.amount > 0 && <CancelMoneyOut groupId={group.id} entryId={e.id} />}
              {isOdayga && e.source === "PROOF" && !e.onBankStatement && e.amount > 0 && <UndoProof groupId={group.id} entryId={e.id} />}
              {isOdayga && e.source !== "OPENING_BALANCE" && (
                <CorrectEntry
                  groupId={group.id}
                  entryId={e.id}
                  description={e.description}
                  membershipId={e.membershipId}
                  members={members.map((m) => ({ membershipId: m.membershipId, name: m.name }))}
                  canChangePayer={e.direction === "IN" && e.source === "STATEMENT"}
                />
              )}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
  /** One box for each month, newest open, with the month's closing balance on it. */
  const byMonth = (lines: Line[]) => {
    const months = [...new Set(lines.map((e) => monthOf(e.date)))].map((key) => lines.filter((e) => monthOf(e.date) === key));
    // Money that was there before the first statement did not come in that month.
    const total = (month: Line[], direction: Line["direction"]) =>
      month.reduce((sum, e) => sum + (e.direction === direction && e.source !== "OPENING_BALANCE" ? e.amount : 0), 0);
    return months.map((month, i) => (
      <details key={monthOf(month[0]!.date)} open={i === 0} className="group/month grid">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-soft px-3 py-2 text-sm font-bold text-deep [&::-webkit-details-marker]:hidden">
          <span className="grid min-w-0 flex-1 gap-2">
            <span>
              {month[0]!.balanceAfter === null
                ? monthName(month[0]!.date)
                : t("money.monthEnd", { month: monthName(month[0]!.date), amount: signed(month[0]!.balanceAfter) })}
            </span>
            <span className="grid grid-cols-3 gap-2">
              <span>
                <span className="block text-xs font-normal text-mute">{t("money.in")}</span>
                <span className="text-good">{formatPounds(total(month, "IN"))}</span>
              </span>
              <span>
                <span className="block text-xs font-normal text-mute">{t("money.out")}</span>
                <span className="text-bad">{formatPounds(total(month, "OUT"))}</span>
              </span>
              <span>
                <span className="block text-xs font-normal text-mute">{t("money.difference")}</span>
                <Difference pence={total(month, "IN") - total(month, "OUT")} />
              </span>
            </span>
          </span>
          <span aria-hidden className="text-lg leading-none group-open/month:rotate-90">›</span>
        </summary>
        <div className="mt-2">{listOf(month)}</div>
      </details>
    ));
  };
  const statements = view === "statement" ? await bankStatements(loaded, money.entries) : [];
  const removed = view === "statement" ? await removedStatements(loaded) : [];
  const opened = statements.find((x) => x.id === show);
  const showAll = !opened && show === "all";
  const waitingLines = money.entries.filter((e) => !e.onBankStatement);
  const period = (x: { from: Date; to: Date }) => t("stmt.period", { from: day(x.from), to: day(x.to) });

  return (
    <>
      {opened && (
        <>
          <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
            <h2 className="text-center text-lg font-extrabold text-deep">{period(opened)}</h2>
            <dl className="grid grid-cols-2 gap-2 text-center">
              {[
                { label: t("stmt.start"), value: opened.opening === null ? "–" : signed(opened.opening), look: "text-deep" },
                { label: t("stmt.end"), value: opened.closing === null ? "–" : signed(opened.closing), look: "text-deep" },
                { label: t("money.in"), value: formatPounds(opened.totalIn), look: "text-good" },
                { label: t("money.out"), value: formatPounds(opened.totalOut), look: "text-bad" },
              ].map((x) => (
                <div key={x.label} className="min-w-0 rounded-2xl bg-soft p-2">
                  <dt className="text-xs text-mute">{x.label}</dt>
                  <dd className={`text-lg font-extrabold break-words ${x.look}`}>{x.value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-center text-sm">
              {t("money.difference")}: <Difference pence={opened.totalIn - opened.totalOut} />
            </p>
            {opened.differs && <p role="alert" className="rounded-xl bg-bad-soft p-3 text-sm text-bad">{t("stmt.differs")}</p>}
            <ShareReport href={`/groups/${group.id}/report/${opened.id}`} name={`report-${opened.to.toISOString().slice(0, 10)}.pdf`} label={period(opened)} />
          </section>
          {new Set(opened.entries.map((e) => monthOf(e.date))).size > 1 ? byMonth(opened.entries) : listOf(opened.entries)}
          {isOdayga && <RemoveStatement groupId={group.id} statementId={opened.id} />}
        </>
      )}

      {view === "statement" && !opened && !showAll && (
        <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
          <h2 className={statements.length > 1 ? "text-center text-sm font-bold text-deep" : "sr-only"}>{t(statements.length > 1 ? "stmt.all" : "money.title")}</h2>
          <dl className="grid grid-cols-2 items-end gap-2 text-center">
            <div className="min-w-0">
              <dt className="text-xs text-mute">{t("money.net")}</dt>
              <dd className="text-xl leading-tight font-extrabold tracking-tight break-words text-deep sm:text-3xl">{signed(money.totalIn - money.totalOut)}</dd>
              {bankDate && <dd aria-hidden className="text-xs">&nbsp;</dd>}
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-bold text-deep">{t("money.balance")}</dt>
              <dd className="text-xl leading-tight font-extrabold tracking-tight break-words text-deep sm:text-3xl">{signed(endBalance)}</dd>
              {bankDate && <dd className="text-xs text-mute">{t("money.balanceOn", { date: day(bankDate) })}</dd>}
            </div>
          </dl>
          <dl className="grid grid-cols-2 divide-x divide-line rounded-2xl bg-soft py-2 text-center">
            <div>
              <dt className="text-xs text-mute">{t("money.in")}</dt>
              <dd className="font-bold text-good">{formatPounds(money.totalIn)}</dd>
            </div>
            <div>
              <dt className="text-xs text-mute">{t("money.out")}</dt>
              <dd className="font-bold text-bad">{formatPounds(money.totalOut)}</dd>
            </div>
          </dl>
          {pct !== null && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("money.progress")}>
                <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 text-center text-xs text-mute">{t("money.ofGoal", { pct, goal: formatPounds(group.goalPence!) })}</p>
            </div>
          )}
          {money.bank?.differs ? (
            <BankWarning loaded={loaded} money={money} />
          ) : (
            // Nothing to say until a bank statement has been added.
            money.bank && (
              <p className="text-center text-xs text-mute">
                {money.bank.balance === null
                  ? t("money.noBalanceCol", { when: when(money.bank.uploadedAt) })
                  : t("money.matches", { amount: signed(money.bank.balance), date: day(money.bank.upTo!) })}
                {money.notOnStatement !== 0 && ` ${t("money.notOnStatement", { amount: signed(money.notOnStatement) })}`}
                {money.outNotOnStatement !== 0 && ` ${t("money.outNotOnStatement", { amount: formatPounds(money.outNotOnStatement) })}`}
              </p>
            )
          )}
        </section>
      )}

      {view === "statement" && !opened && !showAll && isOdayga && (
        <div className="grid grid-cols-2 gap-3">
          <Link href={`/groups/${group.id}?view=add`} className="flex min-h-12 items-center justify-center rounded-full bg-brand px-3 text-center text-sm font-bold text-white">
            {t("money.add")}
          </Link>
          <Link href={`/groups/${group.id}?view=out`} className="flex min-h-12 items-center justify-center rounded-full border border-line bg-white px-3 text-center text-sm font-bold text-deep">
            {t("money.recordOut")}
          </Link>
        </div>
      )}

      {view === "out" && isOdayga && (
        <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
          <h2 className="text-lg font-extrabold text-deep">{t("money.recordOut")}</h2>
          <MoneyOutForm groupId={group.id} />
        </section>
      )}

      {view === "proofs" && isOdayga && (
        <section className="grid gap-4 rounded-3xl border border-line p-4">
          <h2 className="text-lg font-bold">{t("money.proofsTitle", { n: waiting.length })}</h2>
          {waiting.length === 0 ? (
            <p className="text-mute">{t("money.nothing")}</p>
          ) : (
            <ul className="grid gap-3">
              {waiting.map((p) => (
                <li key={p.id} className="grid gap-3 rounded-xl bg-soft p-4">
                  <div>
                    <p className="text-lg font-semibold break-words">{t("money.paid", { who: who(p.who), amount: formatPounds(p.amount) })}</p>
                    <p className="text-sm text-mute">
                      {t("money.paidSent", { date: day(p.paidOn), when: when(p.sentAt) })}
                      {p.note && ` · ${p.note}`}
                    </p>
                    <Link href={`/groups/${group.id}/proof/${p.id}`} target="_blank" className="mt-1 inline-block font-semibold text-deep underline">
                      {p.fileType === "application/pdf" ? t("money.openPdf") : t("money.openPhoto")}
                    </Link>
                  </div>
                  <DecideProof groupId={group.id} proofId={p.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {view === "upload" && isOdayga && (
        <section className="grid gap-3 rounded-3xl border border-line p-4">
          <h2 className="text-lg font-bold">{t("money.addStatement")}</h2>
          <StatementUpload groupId={group.id} />
        </section>
      )}

      {view === "pay" && (
      <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
        <h2 className="text-lg font-extrabold text-deep">{t("money.iPaid")}</h2>
        <ProofForm groupId={group.id} reference={memberReference(me.membershipId)} />
        {proofs.some((p) => p.mine) && (
          <>
            <h3 className="mt-3 text-lg font-bold">{t("money.myProofs")}</h3>
            <ul className="grid gap-2">
              {proofs
                .filter((p) => p.mine)
                .map((p) => (
                  <li key={p.id} className="rounded-2xl border border-line p-3">
                    <p className="flex items-center justify-between gap-3 text-sm font-semibold">
                      <span>{t("money.myProof", { amount: formatPounds(p.amount), date: day(p.paidOn) })}</span>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs ${p.status === "REJECTED" ? "bg-bad-soft text-bad" : p.status === "ACCEPTED" ? "bg-lime text-deep" : "bg-soft text-mute"}`}>{t(`status.${p.status}`)}</span>
                    </p>
                    {p.rejectReason && <p className="mt-1">{t("money.reason", { reason: p.rejectReason })}</p>}
                  </li>
                ))}
            </ul>
          </>
        )}
        {isOdayga && decided.some((p) => !p.mine) && (
          <p className="text-sm text-mute">
            {decided.filter((p) => !p.mine).length === 1
              ? t("money.checkedOne")
              : t("money.checkedMany", { n: decided.filter((p) => !p.mine).length })}
          </p>
        )}
      </section>
      )}

      {showAll && (
        <section className="grid gap-2">
          <h2 className="text-lg font-extrabold text-deep">{t("stmt.all")}</h2>
          {byMonth(money.entries)}
        </section>
      )}

      {view === "statement" && !opened && !showAll && (
        <>
          {statements.length > 0 && (
            <section className="grid gap-2">
              <h2 className="text-lg font-extrabold text-deep">{t("stmt.list")}</h2>
              <p className="text-sm text-mute">{t("stmt.listText")}</p>
              <ul className="grid gap-2">
                {statements.map((x) => (
                  <li key={x.id}>
                    <Link href={`/groups/${group.id}?view=statement&s=${x.id}`} className="grid gap-2 rounded-2xl border border-line bg-white p-3 shadow-sm hover:shadow-lg">
                      <span className="flex items-center justify-between gap-3 font-bold text-deep">
                        <span className="min-w-0">{period(x)}</span>
                        <span aria-hidden className="text-xl leading-none">›</span>
                      </span>
                      <span className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                        <span>
                          <span className="block text-xs text-mute">{t("money.in")}</span>
                          <span className="font-bold text-good">{formatPounds(x.totalIn)}</span>
                        </span>
                        <span>
                          <span className="block text-xs text-mute">{t("money.out")}</span>
                          <span className="font-bold text-bad">{formatPounds(x.totalOut)}</span>
                        </span>
                        <span>
                          <span className="block text-xs text-mute">{t("money.difference")}</span>
                          <Difference pence={x.totalIn - x.totalOut} />
                        </span>
                        <span>
                          <span className="block text-xs text-mute">{t("money.balance")}</span>
                          <span className="font-bold text-deep">{x.closing === null ? "–" : signed(x.closing)}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={`/groups/${group.id}?view=statement&s=all`} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-soft px-3 py-2 text-sm font-bold text-deep">
                <span>
                  {t("stmt.all")}
                  <span className="block text-xs font-normal text-mute">{t("stmt.allText")}</span>
                </span>
                <span aria-hidden className="text-xl leading-none">›</span>
              </Link>
            </section>
          )}
          {removed.map((r) => (
            <p key={r.id} className="text-xs text-mute">
              {t("rs.removed", { from: day(r.from), to: day(r.to), date: formatDay(r.at, t.lang) })}
            </p>
          ))}
          {(statements.length === 0 || waitingLines.length > 0) && (
            <section className="grid gap-2">
              <h2 className="text-lg font-extrabold text-deep">{t(statements.length ? "stmt.waiting" : "money.statement")}</h2>
              {statements.length ? (
                // The running balance belongs to the full list, so it is left out here.
                listOf(waitingLines.map((e) => ({ ...e, balanceAfter: null })))
              ) : money.entries.length === 0 ? (
                <p className="text-mute">{t("money.empty")}</p>
              ) : (
                listOf(money.entries)
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
