import Link from "next/link";
import { Avatar } from "@/components/ui";
import { unreadCount } from "@/lib/chat";
import type { Viewer } from "@/lib/dal";
import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { groupMoney, listProofs } from "@/lib/money";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));
const monthKey = (d: Date) => d.toISOString().slice(0, 7);

/** The group's home: balance first, the main actions, what needs attention, who has paid this month. */
export async function Dashboard({ viewer, loaded }: { viewer: Viewer; loaded: LoadedGroup }) {
  const t = await getT();
  const { group, members, me } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const [money, proofs, unread] = await Promise.all([groupMoney(loaded), listProofs(viewer, loaded), unreadCount(loaded)]);
  const myProofs = proofs.filter((p) => p.mine);
  const waitingMine = myProofs.filter((p) => p.status === "PENDING").length;
  const rejectedMine = myProofs.filter((p) => p.status === "REJECTED").length;
  const base = `/groups/${group.id}`;
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name === "The odayga" ? t("common.theOdayga") : name);

  const now = new Date();
  const month = new Intl.DateTimeFormat(t.lang === "so" ? "so" : "en-GB", { month: "long", timeZone: "UTC" }).format(now);
  const paid = new Set(
    money.entries.filter((e) => e.direction === "IN" && e.membershipId && monthKey(e.date) === monthKey(now)).map((e) => e.membershipId),
  );
  const paidCount = members.filter((m) => paid.has(m.membershipId)).length;
  const pct = group.goalPence ? Math.max(0, Math.min(100, Math.round((money.balance / group.goalPence) * 100))) : null;

  const actions = [
    { href: `${base}?view=pay`, icon: "+", label: t("money.iPaid") },
    ...(isOdayga
      ? [
          { href: `${base}?view=out`, icon: "−", label: t("money.recordOut") },
          { href: `${base}?view=upload`, icon: "↑", label: t("money.addStatement") },
        ]
      : []),
    { href: `${base}?view=members`, icon: "◎", label: isOdayga ? t("group.jumpInvite") : t("group.members") },
    { href: `${base}/chat`, icon: "✉", label: unread ? `${t("group.chat")} (${t("group.newCount", { n: unread })})` : t("group.chat") },
  ];

  return (
    <>
      <section className="grid gap-4 rounded-3xl bg-deep bg-[radial-gradient(circle_at_90%_0%,var(--color-brand),transparent_55%)] p-6 text-white shadow-xl">
        <div>
          <p className="text-sm text-lime">{isOdayga ? t("group.youOdayga") : t("group.youMember")}</p>
          <h1 className="font-display text-3xl break-words">{group.name}</h1>
          {group.purpose && <p className="text-white/75 break-words">{group.purpose}</p>}
        </div>
        <div>
          <p className="text-sm text-white/75">{t("money.title")}</p>
          <p className="text-5xl font-bold tracking-tight break-words">{signed(money.balance)}</p>
        </div>
        {pct !== null && (
          <div>
            <div className="h-3 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("money.progress")}>
              <div className="h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-sm text-white/75">{t("money.ofGoal", { pct, goal: formatPounds(group.goalPence!) })}</p>
          </div>
        )}
        <dl className="grid grid-cols-2 gap-3 border-t border-white/20 pt-4">
          <div>
            <dt className="text-sm text-white/75">{t("money.in")}</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalIn)}</dd>
          </div>
          <div>
            <dt className="text-sm text-white/75">{t("money.out")}</dt>
            <dd className="text-xl font-bold">{formatPounds(money.totalOut)}</dd>
          </div>
        </dl>
        <p className="text-sm text-white/75">
          {t("group.freeUntil")}: {formatDay(group.freeUntil, t.lang)}
        </p>
      </section>

      {money.bank?.differs && (
        <div role="alert" className="rounded-3xl border-2 border-bad bg-bad-soft p-4 text-bad">
          <p className="font-bold">{t("money.disagree")}</p>
          <p className="mt-1">
            {t("money.disagreeText", { bank: signed(money.bank.balance!), date: day(money.bank.upTo!), app: signed(money.bank.confirmed) })}{" "}
            {isOdayga ? t("money.disagreeOdayga") : t("money.disagreeMember")}
          </p>
        </div>
      )}

      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {actions.map((a) => (
          <Link key={a.href} href={a.href} className="flex min-h-28 flex-col items-start gap-3 rounded-3xl border border-line bg-white p-4 font-bold text-deep shadow-sm transition-shadow hover:shadow-lg">
            <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-deep text-xl text-lime">{a.icon}</span>
            <span className="min-w-0 break-words">{a.label}</span>
          </Link>
        ))}
      </nav>

      {isOdayga && money.pendingProofs > 0 && (
        <Link href={`${base}?view=proofs`} className="flex min-h-14 items-center rounded-2xl bg-bad-soft p-4 font-bold text-bad">
          {t("money.proofsTitle", { n: money.pendingProofs })}
        </Link>
      )}

      {myProofs.length > 0 && (
        <Link href={`${base}?view=pay`} className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-2xl bg-soft p-4 font-semibold">
          <span>{t("money.myProofs")}</span>
          <span className="text-sm">
            {waitingMine > 0 && `${t("status.PENDING")}: ${waitingMine}`}
            {rejectedMine > 0 && <span className="ml-3 text-bad">{`${t("status.REJECTED")}: ${rejectedMine}`}</span>}
          </span>
        </Link>
      )}

      {isOdayga && members.length === 1 && money.entries.length === 0 && (
        <section className="grid gap-3 rounded-3xl border-2 border-deep p-5">
          <h2 className="text-xl font-bold">{t("dash.start")}</h2>
          {!loaded.feeDue && (
            <Link href={`${base}?view=members`} className="flex min-h-12 items-center rounded-xl bg-soft px-4 font-semibold">
              1. {t("group.inviteTitle")}
            </Link>
          )}
          <Link href={`${base}?view=upload`} className="flex min-h-12 items-center rounded-xl bg-soft px-4 font-semibold">
            {loaded.feeDue ? 1 : 2}. {t("money.addStatement")}
          </Link>
        </section>
      )}

      <section className="grid gap-3">
        <h2 className="text-xl font-bold">{t("dash.paidCount", { month, n: paidCount, total: members.length })}</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {members.map((m) => {
            const name = who(m.name);
            const done = paid.has(m.membershipId);
            return (
              <li key={m.membershipId} className="grid justify-items-center gap-1 text-center">
                <span className={`rounded-full border-4 ${done ? "border-lime" : "border-line opacity-60"}`}>
                  <Avatar name={name} image={m.image} size={48} />
                </span>
                <span className="w-full truncate text-sm font-semibold">{name}</span>
                <span className="text-xs text-mute">{done ? t("dash.paid") : t("dash.notYet")}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t("dash.latest")}</h2>
          <Link href={`${base}?view=statement`} className="inline-flex min-h-11 items-center font-semibold underline">
            {t("dash.seeAll")}
          </Link>
        </div>
        {money.entries.length === 0 ? (
          <p className="text-mute">{t("money.empty")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {money.entries.slice(0, 3).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{e.who ? who(e.who) : e.description}</p>
                  <p className="text-sm text-mute">{day(e.date)}</p>
                </div>
                <p className={`font-bold ${e.direction === "IN" ? "text-good" : "text-bad"}`}>
                  {e.direction === "IN" ? "+" : "−"}
                  {formatPounds(e.amount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
