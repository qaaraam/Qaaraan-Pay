import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { Alert, Avatar } from "@/components/ui";
import { groupCode, loadGroup, openInvites, pausedIn, stoppedIn } from "@/lib/groups";
import { BillingSection, FeeSection } from "./billing-section";
import Link from "next/link";
import { PayButton } from "../billing-forms";
import { OPERATOR } from "@/lib/legal";
import { memberReference } from "@/lib/money";
import { siteUrl } from "@/lib/site-url";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { Dashboard } from "./dashboard";
import { NotificationsCard } from "@/components/notifications";
import { pushPublicKey } from "@/lib/push";
import { MoneySection } from "./money-section";
import { ReportsSection } from "./reports-section";
import { AskForm } from "../money-forms";
import { GroupDetailsForm, InviteForm, LeaveGroup, MemberActions, WaitingInvite } from "../group-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("group.title") };
}

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[groupId]">) {
  const viewer = await requireViewer();
  const t = await getT();
  const day = (d: Date) => formatDay(d, t.lang);
  const { groupId } = await params;
  const query = await searchParams;
  const paidParam = query.paid;
  const paid = typeof paidParam === "string" ? paidParam : undefined;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) {
    const stopped = await stoppedIn(viewer, groupId);
    if (stopped) {
      return (
        <section className="grid gap-4 rounded-3xl border-2 border-bad bg-white p-6">
          <h1 className="text-3xl font-bold break-words">{stopped.name}</h1>
          <p className="text-lg">{t(`stop.${stopped.stop}`)}</p>
          {stopped.reason && <p className="rounded-xl bg-bad-soft p-3 text-bad break-words">{t("stop.reason", { reason: stopped.reason })}</p>}
          {stopped.stillPaying && (
            <>
              <p>{t("stop.stillPaying")}</p>
              <PayButton groupId={groupId} kind="manage" label={t("bill.manage")} />
            </>
          )}
          <p>{t("stop.contact", { code: stopped.code })}</p>
          {OPERATOR.email && (
            <a href={`mailto:${OPERATOR.email}`} className="inline-flex min-h-11 items-center font-semibold underline">
              {OPERATOR.email}
            </a>
          )}
        </section>
      );
    }
    const paused = await pausedIn(viewer, groupId);
    if (!paused) notFound();
    return (
      <section className="grid gap-4 rounded-3xl border-2 border-deep p-6">
        <h1 className="text-3xl font-bold break-words">{paused.name}</h1>
        <p className="text-lg">{t("group.paused")}</p>
        <PayButton groupId={groupId} kind="monthly" label={t("group.payMonthly")} />
        <div className="border-t border-line pt-4">
          <LeaveGroup groupId={groupId} />
        </div>
      </section>
    );
  }

  const { group, members, me } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const asked = typeof query.view === "string" ? query.view : "home";
  const open = ["statement", "members", "pay", "report", ...(isOdayga ? ["add", "upload", "out", "ask", "proofs", "details"] : [])];
  const view = open.includes(asked) ? asked : "home";
  const invites = isOdayga && view === "members" ? await openInvites(loaded) : [];
  const base = await siteUrl();
  const roleName = (role: string) => (role === "ODAYGA" ? t("role.odayga") : t("role.member"));
  const memberName = (name: string) => (name === "Former member" ? t("common.formerMember") : name);

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      {view !== "home" && (
        <div>
          <Link href={view === "statement" && query.s ? `/groups/${group.id}?view=statement` : `/groups/${group.id}`} className="inline-flex min-h-11 items-center font-semibold underline">
            ← {view === "statement" && query.s ? t("stmt.back") : group.name}
          </Link>
        </div>
      )}

      {isOdayga && !viewer.twoFactorEnabled && (
        <Alert>
          {t("group.twoStepNeed")}{" "}
          <Link href={`/account/security?next=/groups/${group.id}`} className="font-semibold underline">
            {t("group.openSecurity")}
          </Link>
        </Alert>
      )}

      {view === "home" && (
        <>
          {isOdayga && loaded.feeDue ? (
            <FeeSection groupId={group.id} paid={paid} />
          ) : (
            <BillingSection groupId={group.id} access={me.access} paid={paid} />
          )}
          <NotificationsCard publicKey={pushPublicKey()} compact />
          <Dashboard viewer={viewer} loaded={loaded} />
        </>
      )}

      {(view === "statement" || view === "pay" || view === "upload" || view === "out" || view === "proofs") && (
        <MoneySection viewer={viewer} loaded={loaded} view={view} show={typeof query.s === "string" ? query.s : undefined} />
      )}

      {view === "report" && <ReportsSection loaded={loaded} />}

      {view === "ask" && (
        <section className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm">
          <h2 className="text-lg font-extrabold text-deep">{t("ask.button")}</h2>
          <AskForm groupId={group.id} members={members.filter((m) => m.userId !== viewer.id).map((m) => ({ membershipId: m.membershipId, name: m.name }))} />
        </section>
      )}

      {view === "add" && (
        <section className="grid gap-3">
          <h2 className="text-xl font-bold">{t("money.add")}</h2>
          {[
            { to: "pay", icon: "+", title: t("money.addOne"), text: t("money.addOneText") },
            { to: "upload", icon: "↑", title: t("money.addMany"), text: t("money.addManyText") },
          ].map((o) => (
            <Link key={o.to} href={`/groups/${group.id}?view=${o.to}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm hover:shadow-lg">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-deep text-xl text-lime">{o.icon}</span>
              <span className="min-w-0">
                <span className="block font-bold text-deep">{o.title}</span>
                <span className="block text-sm text-mute">{o.text}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {view === "members" && (
        <>
          {/* Closed until asked for, so the members are what you see first. */}
          {isOdayga && !loaded.feeDue && (
            <details className="group grid">
              <summary className="ml-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="text-lg leading-none group-open:rotate-45">+</span>
                {t("group.inviteTitle")}
              </summary>
              <div className="mt-2 grid gap-2 rounded-2xl border border-line bg-white p-3 text-sm shadow-sm">
                <p className="text-mute">{t("group.inviteText")}</p>
                <InviteForm groupId={group.id} />
              </div>
            </details>
          )}

          {invites.length > 0 && (
            <section className="grid gap-3 rounded-3xl border border-line p-4">
              <h2 className="text-lg font-bold">{t("inv.waiting", { n: invites.length })}</h2>
              <ul className="grid gap-2">
                {invites.map((i) => (
                  <WaitingInvite key={i.id} groupId={group.id} invite={{ id: i.id, name: i.name, email: i.email, link: `${base}/join/${i.token}`, until: day(i.expiresAt) }} />
                ))}
              </ul>
            </section>
          )}

          <section className="grid gap-3 rounded-3xl border border-line p-4">
            <h2 className="text-lg font-bold">{t("group.membersTitle", { n: members.length })}</h2>
            <p className="text-sm text-mute">{t("group.staffNote")}</p>
            <ul className="grid gap-2">
              {members.map((m) => (
                <li key={m.membershipId} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-soft p-3">
                  <Avatar name={memberName(m.name)} image={m.image} size={40} />
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {memberName(m.name)}
                      {m.userId === viewer.id && <span className="font-normal text-mute"> {t("group.you")}</span>}
                    </p>
                    <p className="text-sm text-mute">{t("group.joined", { role: roleName(m.role), date: day(m.joinedAt) })}</p>
                    {isOdayga && m.suspended && <p className="text-sm font-semibold text-bad">{t("stop.memberTag")}</p>}
                  </div>
                  {isOdayga && m.role === "MEMBER" && (
                    <div className="col-span-2">
                      <MemberActions groupId={group.id} membershipId={m.membershipId} name={m.name} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {!isOdayga && (
            <section className="grid gap-3 rounded-3xl border border-line p-6">
              <h2 className="text-xl font-bold">{t("group.leaveTitle")}</h2>
              <LeaveGroup groupId={group.id} />
            </section>
          )}

          {!isOdayga && (
            <section className="grid gap-2 rounded-3xl border border-line p-6">
              <h2 className="text-xl font-bold">{t("head.goneTitle")}</h2>
              <p>{t("head.goneText", { code: groupCode(group.id), ref: memberReference(me.membershipId) })}</p>
              {OPERATOR.email && (
                <a href={`mailto:${OPERATOR.email}`} className="inline-flex min-h-11 items-center font-semibold underline">
                  {OPERATOR.email}
                </a>
              )}
            </section>
          )}
        </>
      )}

      {view === "details" && (
        <section className="grid gap-3 rounded-3xl border border-line p-6">
          <h2 className="text-xl font-bold">{t("group.detailsTitle")}</h2>
          <p className="text-mute">{t("group.code", { code: groupCode(group.id) })}</p>
          <GroupDetailsForm
            groupId={group.id}
            initial={{ name: group.name, purpose: group.purpose, goal: group.goalPence ? (group.goalPence / 100).toFixed(2) : "" }}
          />
        </section>
      )}
    </div>
  );
}
