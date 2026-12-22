import Link from "next/link";
import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { entryHistory, groupMoney, listProofs, memberReference } from "@/lib/money";
import type { Viewer } from "@/lib/dal";
import { formatDay, formatWhen } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { CorrectEntry, DecideProof, ProofForm, StatementUpload } from "../money-forms";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));

export type MoneyView = "proofs" | "upload" | "pay" | "statement";

export async function MoneySection({ viewer, loaded, view }: { viewer: Viewer; loaded: LoadedGroup; view: MoneyView }) {
  const t = await getT();
  // Bank and proof dates are stored at midnight UTC.
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const when = (d: Date) => formatWhen(d, t.lang);
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name === "The odayga" ? t("common.theOdayga") : name);
  const field = (f: string) => (f === "who paid" ? t("money.fieldWho") : f === "description" ? t("money.fieldDescription") : f);
  const changed = (v: string) => (v === "Not known" ? t("common.notKnown") : who(v));
  const { group, me, members } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const [money, proofs] = await Promise.all([groupMoney(loaded), listProofs(viewer, loaded)]);
  const histories = new Map(
    await Promise.all(money.entries.filter((e) => e.corrections > 0).map(async (e) => [e.id, await entryHistory(loaded, e.id)] as const)),
  );
  const pct = group.goalPence ? Math.max(0, Math.min(100, Math.round((money.balance / group.goalPence) * 100))) : null;
  const waiting = proofs.filter((p) => p.status === "PENDING");
  const decided = proofs.filter((p) => p.status !== "PENDING");

  return (
    <>
      {view === "statement" && (
      <section className="grid gap-4 rounded-3xl bg-deep p-6 text-white">
        <h2 className="text-xl font-bold">{t("money.title")}</h2>
        <p className="text-5xl font-bold tracking-tight">{signed(money.balance)}</p>
        {pct !== null && (
          <div>
            <div className="h-4 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("money.progress")}>
              <div className="h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-white/75">{t("money.ofGoal", { pct, goal: formatPounds(group.goalPence!) })}</p>
          </div>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-4">
            <dt className="text-sm text-white/75">{t("money.in")}</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalIn)}</dd>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <dt className="text-sm text-white/75">{t("money.out")}</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalOut)}</dd>
          </div>
        </dl>
        {!money.bank ? (
          <p className="text-white/75">{t("money.noBank")}</p>
        ) : money.bank.differs ? (
          <div role="alert" className="rounded-xl border-2 border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-bold">{t("money.disagree")}</p>
            <p className="mt-1">
              {t("money.disagreeText", { bank: signed(money.bank.balance!), date: day(money.bank.upTo!), app: signed(money.bank.confirmed) })}{" "}
              {isOdayga ? t("money.disagreeOdayga") : t("money.disagreeMember")}
            </p>
          </div>
        ) : (
          <p className="text-white/75">
            {money.bank.balance === null
              ? t("money.noBalanceCol", { when: when(money.bank.uploadedAt) })
              : t("money.matches", { amount: signed(money.bank.balance), date: day(money.bank.upTo!) })}
            {money.notOnStatement !== 0 && ` ${t("money.notOnStatement", { amount: signed(money.notOnStatement) })}`}
          </p>
        )}
      </section>
      )}

      {view === "proofs" && isOdayga && (
        <section className="grid gap-4 rounded-3xl border border-line p-6">
          <h2 className="text-xl font-bold">{t("money.proofsTitle", { n: waiting.length })}</h2>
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
        <section className="grid gap-3 rounded-3xl border border-line p-6">
          <h2 className="text-xl font-bold">{t("money.addStatement")}</h2>
          <StatementUpload groupId={group.id} />
        </section>
      )}

      {view === "pay" && (
      <section className="grid gap-3 rounded-3xl border border-line p-6">
        <h2 className="text-xl font-bold">{t("money.iPaid")}</h2>
        <ProofForm groupId={group.id} reference={memberReference(me.membershipId)} />
        {proofs.some((p) => p.mine) && (
          <>
            <h3 className="mt-3 text-lg font-bold">{t("money.myProofs")}</h3>
            <ul className="grid gap-2">
              {proofs
                .filter((p) => p.mine)
                .map((p) => (
                  <li key={p.id} className="rounded-xl bg-soft p-3">
                    <p className="font-semibold">
                      {t("money.myProof", { amount: formatPounds(p.amount), date: day(p.paidOn) })} ·{" "}
                      <span className={p.status === "REJECTED" ? "text-red-800" : p.status === "ACCEPTED" ? "text-deep" : "text-mute"}>{t(`status.${p.status}`)}</span>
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

      {view === "statement" && (
      <section className="grid gap-3 rounded-3xl border border-line p-6">
        <h2 className="text-xl font-bold">{t("money.statement")}</h2>
        {money.entries.length === 0 ? (
          <p className="text-mute">{t("money.empty")}</p>
        ) : (
          <ul className="grid gap-2">
            {money.entries.map((e) => (
              <li key={e.id}>
                <details className="rounded-xl bg-soft p-3">
                  <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 list-none">
                    <span className="font-semibold break-words">{e.who ? who(e.who) : e.description}</span>
                    <span className={`font-bold ${e.direction === "IN" ? "text-deep" : "text-red-800"}`}>
                      {e.direction === "IN" ? "+" : "−"}
                      {formatPounds(e.amount)}
                    </span>
                    <span className="text-sm text-mute">
                      {day(e.date)}
                      {e.who && ` · ${e.description}`}
                      {e.corrections > 0 && ` · ${t("money.corrected")}`}
                    </span>
                    <span className="text-sm text-mute">{signed(e.balanceAfter)}</span>
                  </summary>
                  <div className="mt-3 grid gap-2 text-sm">
                    <p>
                      {t(`source.${e.source}`)} · {e.onBankStatement ? t("money.onBank") : t("money.notOnBank")}
                    </p>
                    {(histories.get(e.id) ?? []).map((h, i) => (
                      <p key={i} className="text-mute">
                        {t("money.change", { when: when(h.at), by: who(h.by), field: field(h.field), old: changed(h.old), now: changed(h.now) })}
                      </p>
                    ))}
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
        )}
      </section>
      )}
    </>
  );
}
