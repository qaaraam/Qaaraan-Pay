import Link from "next/link";
import { Avatar } from "@/components/ui";
import { openAsks } from "@/lib/asks";
import { unreadCount } from "@/lib/chat";
import type { Viewer } from "@/lib/dal";
import { formatPounds, type LoadedGroup } from "@/lib/groups";
import { groupMoney, listProofs } from "@/lib/money";
import { monthly } from "@/lib/monthly";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { KeepHead } from "../group-forms";
import { CloseAsk } from "../money-forms";
import { BankWarning } from "./bank-warning";
import { MoneyChart } from "./money-chart";

const signed = (p: number) => (p < 0 ? `−${formatPounds(-p)}` : formatPounds(p));
const monthKey = (d: Date) => d.toISOString().slice(0, 7);

/** The group's home: balance first, the main actions, what needs attention, who has paid this month. */
export async function Dashboard({ viewer, loaded }: { viewer: Viewer; loaded: LoadedGroup }) {
  const t = await getT();
  const { group, members, me } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const [money, proofs, unread, asks] = await Promise.all([groupMoney(loaded), listProofs(viewer, loaded), unreadCount(loaded), openAsks(loaded)]);
  const myProofs = proofs.filter((p) => p.mine);
  const waitingMine = myProofs.filter((p) => p.status === "PENDING").length;
  const rejectedMine = myProofs.filter((p) => p.status === "REJECTED").length;
  const base = `/groups/${group.id}`;
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name === "The odayga" ? t("common.theOdayga") : name);

  const now = new Date();
  const month = new Intl.DateTimeFormat(t.lang === "so" ? "so" : "en-GB", { month: "long", timeZone: "UTC" }).format(now);
  const paid = new Set(
    money.entries.filter((e) => e.direction === "IN" && e.amount > 0 && e.membershipId && monthKey(e.date) === monthKey(now)).map((e) => e.membershipId),
  );
  const paidCount = members.filter((m) => paid.has(m.membershipId)).length;
  // If statements are missing, the bank is right about what is there now, so the app follows it.
  const balance = money.balance + (money.bank?.differs ? money.bank.balance! - money.bank.confirmed : 0);
  const pct = group.goalPence ? Math.max(0, Math.min(100, Math.round((balance / group.goalPence) * 100))) : null;

  const months = monthly(money.entries, now);
  const thisMonth = months[months.length - 1]!;
  const change = thisMonth.end - thisMonth.start;

  // On phones only the pages that are not on the bottom bar get a button here.
  const actions = [
    { href: `${base}?view=${isOdayga ? "add" : "pay"}`, icon: "+", label: isOdayga ? t("money.add") : t("money.iPaid"), inBar: !isOdayga },
    ...(isOdayga
      ? [
          { href: `${base}?view=ask`, icon: "£", label: t("ask.button") },
          { href: `${base}?view=out`, icon: "−", label: t("money.recordOut") },
          // Only while a proof is waiting, as in the sidebar. On phones this is the one way to it.
          ...(money.pendingProofs > 0
            ? [{ href: `${base}?view=proofs`, icon: "✓", label: t("money.proofsTitle", { n: money.pendingProofs }), alert: true }]
            : []),
        ]
      : []),
    { href: `${base}?view=report`, icon: "▤", label: t("report.title") },
    { href: `${base}?view=members`, icon: "◎", label: isOdayga ? t("group.jumpInvite") : t("group.members"), inBar: true },
    { href: `${base}/chat`, icon: "✉", label: unread ? `${t("group.chat")} (${t("group.newCount", { n: unread })})` : t("group.chat"), inBar: true },
  ];

  return (
    <>
      <section className="grid gap-3 rounded-3xl bg-deep bg-[radial-gradient(circle_at_100%_0%,var(--color-brand),transparent_60%)] p-4 text-white">
        <div className="min-w-0">
          <h1 className="text-lg font-bold break-words">{group.name}</h1>
          <p className={`my-1 w-fit rounded-full px-3 py-1 text-xs font-bold ${isOdayga ? "bg-lime text-deep" : "border border-white/50"}`}>{isOdayga ? t("dash.headTitle") : t("dash.memberTitle")}</p>
          {group.purpose && <p className="text-xs text-white/75 break-words">{group.purpose}</p>}
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-white/75">{t("money.title")}</p>
            <p className="text-3xl leading-tight font-extrabold tracking-tight break-words">{signed(balance)}</p>
          </div>
          <p className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${change > 0 ? "bg-white text-good" : change < 0 ? "bg-white text-bad" : "bg-white/15"}`}>
            {change > 0
              ? `▲ ${t("dash.monthUp", { amount: formatPounds(change) })}`
              : change < 0
                ? `▼ ${t("dash.monthDown", { amount: formatPounds(-change) })}`
                : t("dash.monthSame")}
          </p>
        </div>
        {pct !== null && (
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("money.progress")}>
              <div className="h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-white/75">{t("money.ofGoal", { pct, goal: formatPounds(group.goalPence!) })}</p>
          </div>
        )}
        <p className="text-xs text-white/75">
          {t("group.freeUntil")}: {formatDay(group.freeUntil, t.lang)}
        </p>
      </section>

      {loaded.takeover && (
        <section className="grid gap-3 rounded-2xl border-2 border-bad bg-white p-4 shadow-sm">
          <p className="font-bold break-words">{t("head.soon", { name: who(loaded.takeover.name), date: formatDay(loaded.takeover.from, t.lang) })}</p>
          {isOdayga && <KeepHead groupId={group.id} />}
        </section>
      )}

      {asks.map((a) => (
        <section key={a.id} className="grid gap-2 rounded-2xl border-2 border-brand bg-white p-4 shadow-sm">
          <h2 className="text-lg font-extrabold break-words text-deep">
            {t(a.everyone || isOdayga ? "ask.each" : "ask.you", { amount: formatPounds(a.amount) })}
            {a.dueOn && ` ${t("ask.by", { date: day(a.dueOn) })}`}
          </h2>
          <p className="text-sm break-words text-mute">{a.what}</p>
          {isOdayga && <p className="text-sm break-words">{a.everyone ? t("ask.toAll") : t("ask.toSome", { names: a.to.map(who).join(", ") })}</p>}
          {isOdayga ? (
            <div>
              <CloseAsk groupId={group.id} askId={a.id} />
            </div>
          ) : (
            <Link href={`${base}?view=pay`} className="flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-white">
              {t("money.iPaid")}
            </Link>
          )}
        </section>
      ))}

      <dl className="grid grid-cols-2 gap-2">
        {[
          [t("money.in"), money.totalIn, thisMonth.in, "border-[#2456e6]"],
          [t("money.out"), money.totalOut, thisMonth.out, "border-[#d97706]"],
        ].map(([label, all, month_, edge]) => (
          <div key={label as string} className={`rounded-2xl border border-l-4 border-line bg-white p-3 shadow-sm ${edge}`}>
            <dt className="text-xs text-mute">{label}</dt>
            <dd className="text-xl font-extrabold text-deep">{formatPounds(all as number)}</dd>
            <dd className="text-xs text-mute">{t("dash.thisMonth", { amount: formatPounds(month_ as number) })}</dd>
          </div>
        ))}
      </dl>

      <BankWarning loaded={loaded} money={money} />

      <nav className="grid grid-cols-2 gap-2">
        {actions.map((a) => (
          <Link key={a.href} href={a.href} className={`${"inBar" in a && a.inBar ? "hidden lg:flex" : "flex"} min-h-12 items-center gap-2 rounded-2xl border p-2 text-sm font-bold shadow-sm transition-shadow hover:shadow-lg ${"alert" in a && a.alert ? "border-bad bg-bad-soft text-bad" : "border-line bg-white text-deep"}`}>
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-xl bg-deep text-base text-lime">{a.icon}</span>
            <span className="min-w-0 break-words">{a.label}</span>
          </Link>
        ))}
      </nav>

      {myProofs.length > 0 && (
        <Link href={`${base}?view=pay`} className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-2xl bg-soft p-4 font-semibold">
          <span>{t("money.myProofs")}</span>
          <span className="text-sm">
            {waitingMine > 0 && `${t("status.PENDING")}: ${waitingMine}`}
            {rejectedMine > 0 && <span className="ml-3 text-bad">{`${t("status.REJECTED")}: ${rejectedMine}`}</span>}
          </span>
        </Link>
      )}

      <MoneyChart months={months} empty={money.entries.length === 0} />

      <section className="grid gap-3">
        <h2 className="text-xl font-bold">{t("dash.paidCount", { month, n: paidCount, total: members.length })}</h2>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {members.map((m) => {
            const name = who(m.name);
            const done = paid.has(m.membershipId);
            return (
              <li key={m.membershipId} className="grid justify-items-center gap-1 text-center">
                <span className={`rounded-full border-4 ${done ? "border-lime" : "border-line opacity-60"}`}>
                  <Avatar name={name} image={m.image} size={36} />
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
