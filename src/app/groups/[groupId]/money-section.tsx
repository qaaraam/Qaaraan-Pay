import Link from "next/link";
import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { entryHistory, groupMoney, listProofs, memberReference } from "@/lib/money";
import type { Viewer } from "@/lib/dal";
import { CorrectEntry, DecideProof, ProofForm, StatementUpload } from "../money-forms";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));

const SOURCE = { PROOF: "Proof accepted", STATEMENT: "Bank statement", OPENING_BALANCE: "Opening balance" } as const;
const STATUS = { PENDING: "Waiting for the odayga", ACCEPTED: "Accepted", REJECTED: "Rejected" } as const;

export async function MoneySection({ viewer, loaded }: { viewer: Viewer; loaded: LoadedGroup }) {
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
      <section className="grid gap-4 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Money in the account</h2>
        <p className="text-5xl font-bold tracking-tight">{signed(money.balance)}</p>
        {pct !== null && (
          <div>
            <div className="h-4 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to the goal">
              <div className="h-full rounded-full bg-deep" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-mute">
              {pct}% of the {formatPounds(group.goalPence!)} goal
            </p>
          </div>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-soft p-3">
            <dt className="text-sm text-mute">Money in</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalIn)}</dd>
          </div>
          <div className="rounded-xl bg-soft p-3">
            <dt className="text-sm text-mute">Money out</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalOut)}</dd>
          </div>
        </dl>
        {!money.bank ? (
          <p className="text-mute">No bank statement added yet. The total above comes only from accepted proofs.</p>
        ) : money.bank.differs ? (
          <div role="alert" className="rounded-xl border-2 border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-bold">The app and the bank do not agree.</p>
            <p className="mt-1">
              The bank says {signed(money.bank.balance!)} on {day(money.bank.upTo!)}. The lines from the bank in the app add up to{" "}
              {signed(money.bank.confirmed)}. {isOdayga ? "Add the missing statement lines, or check for a gap between statements." : "The odayga has been shown this too."}
            </p>
          </div>
        ) : (
          <p className="text-mute">
            {money.bank.balance === null
              ? `Last bank statement added ${when(money.bank.uploadedAt)}. It had no balance column, so it could not be checked.`
              : `Matches the bank: ${signed(money.bank.balance)} on ${day(money.bank.upTo!)}.`}
            {money.notOnStatement !== 0 && ` ${signed(money.notOnStatement)} from accepted proofs is not on a bank statement yet.`}
          </p>
        )}
      </section>

      {isOdayga && (
        <section className="grid gap-4 rounded-2xl border border-line p-6">
          <h2 className="text-2xl font-bold">Proofs to check ({waiting.length})</h2>
          {waiting.length === 0 ? (
            <p className="text-mute">Nothing to check.</p>
          ) : (
            <ul className="grid gap-3">
              {waiting.map((p) => (
                <li key={p.id} className="grid gap-3 rounded-xl bg-soft p-4">
                  <div>
                    <p className="text-lg font-semibold break-words">
                      {p.who} paid {formatPounds(p.amount)}
                    </p>
                    <p className="text-sm text-mute">
                      Paid {day(p.paidOn)} · sent {when(p.sentAt)}
                      {p.note && ` · ${p.note}`}
                    </p>
                    <Link href={`/groups/${group.id}/proof/${p.id}`} target="_blank" className="mt-1 inline-block font-semibold text-deep underline">
                      Open the {p.fileType === "application/pdf" ? "PDF" : "photo"}
                    </Link>
                  </div>
                  <DecideProof groupId={group.id} proofId={p.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isOdayga && (
        <section className="grid gap-3 rounded-2xl border border-line p-6">
          <h2 className="text-2xl font-bold">Add a bank statement</h2>
          <StatementUpload groupId={group.id} />
        </section>
      )}

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">I paid in</h2>
        <ProofForm groupId={group.id} reference={memberReference(me.membershipId)} />
        {proofs.some((p) => p.mine) && (
          <>
            <h3 className="mt-3 text-lg font-bold">My proofs</h3>
            <ul className="grid gap-2">
              {proofs
                .filter((p) => p.mine)
                .map((p) => (
                  <li key={p.id} className="rounded-xl bg-soft p-3">
                    <p className="font-semibold">
                      {formatPounds(p.amount)} paid {day(p.paidOn)} ·{" "}
                      <span className={p.status === "REJECTED" ? "text-red-800" : p.status === "ACCEPTED" ? "text-deep" : "text-mute"}>{STATUS[p.status]}</span>
                    </p>
                    {p.rejectReason && <p className="mt-1">Reason: {p.rejectReason}</p>}
                  </li>
                ))}
            </ul>
          </>
        )}
        {isOdayga && decided.some((p) => !p.mine) && (
          <p className="text-sm text-mute">
            {decided.filter((p) => !p.mine).length === 1 ? "1 proof" : `${decided.filter((p) => !p.mine).length} proofs`} from members already checked.
          </p>
        )}
      </section>

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Statement</h2>
        {money.entries.length === 0 ? (
          <p className="text-mute">Nothing yet. Payments appear here when a proof is accepted or a bank statement is added.</p>
        ) : (
          <ul className="grid gap-2">
            {money.entries.map((e) => (
              <li key={e.id}>
                <details className="rounded-xl bg-soft p-3">
                  <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 list-none">
                    <span className="font-semibold break-words">{e.who ?? e.description}</span>
                    <span className={`font-bold ${e.direction === "IN" ? "text-deep" : "text-red-800"}`}>
                      {e.direction === "IN" ? "+" : "−"}
                      {formatPounds(e.amount)}
                    </span>
                    <span className="text-sm text-mute">
                      {day(e.date)}
                      {e.who && ` · ${e.description}`}
                      {e.corrections > 0 && " · corrected"}
                    </span>
                    <span className="text-sm text-mute">{signed(e.balanceAfter)}</span>
                  </summary>
                  <div className="mt-3 grid gap-2 text-sm">
                    <p>
                      {SOURCE[e.source]}
                      {e.onBankStatement ? " · on the bank statement" : " · not on a bank statement yet"}
                    </p>
                    {(histories.get(e.id) ?? []).map((h, i) => (
                      <p key={i} className="text-mute">
                        {when(h.at)}: {h.by} changed {h.field} from &ldquo;{h.old}&rdquo; to &ldquo;{h.now}&rdquo;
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
    </>
  );
}
