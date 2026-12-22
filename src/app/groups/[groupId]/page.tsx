import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { Alert, Avatar } from "@/components/ui";
import { activeInvite, formatPounds, loadGroup, pausedIn } from "@/lib/groups";
import { BillingSection, FeeSection } from "./billing-section";
import Link from "next/link";
import { unreadCount } from "@/lib/chat";
import { PayButton } from "../billing-forms";
import { siteUrl } from "@/lib/site-url";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { MoneySection } from "./money-section";
import { GroupDetailsForm, InviteBox, LeaveGroup, MemberActions } from "../group-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("group.title") };
}

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[groupId]">) {
  const viewer = await requireViewer();
  const t = await getT();
  const day = (d: Date) => formatDay(d, t.lang);
  const { groupId } = await params;
  const paidParam = (await searchParams).paid;
  const paid = typeof paidParam === "string" ? paidParam : undefined;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) {
    const paused = await pausedIn(viewer, groupId);
    if (!paused) notFound();
    return (
      <section className="grid gap-4 rounded-2xl border-2 border-deep p-6">
        <h1 className="text-3xl font-bold break-words">{paused.name}</h1>
        <p className="text-lg">{t("group.paused")}</p>
        <PayButton groupId={groupId} kind="monthly" label={t("group.payMonthly")} />
      </section>
    );
  }

  const { group, members, me, cipher } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const invite = isOdayga ? await activeInvite(group.id, cipher) : null;
  const base = await siteUrl();
  const unread = await unreadCount(loaded);
  const twoStepOn = isOdayga
    ? !!(await db.user.findUnique({ where: { id: viewer.id }, select: { twoFactorEnabled: true } }))?.twoFactorEnabled
    : true;
  const roleName = (role: string) => (role === "ODAYGA" ? t("role.odayga") : t("role.member"));
  const memberName = (name: string) => (name === "Former member" ? t("common.formerMember") : name);

  return (
    <div className="grid gap-6">
      {/* Summary: the first thing the odayga sees */}
      <section className="grid gap-5 rounded-2xl bg-deep p-6 text-white">
        <div>
          <p className="text-lime">{isOdayga ? t("group.youOdayga") : t("group.youMember")}</p>
          <h1 className="mt-1 text-3xl leading-tight font-bold break-words sm:text-4xl">{group.name}</h1>
          {group.purpose && <p className="mt-2 text-lime break-words">{group.purpose}</p>}
        </div>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white/10 p-4">
            <dt className="text-sm text-lime">{t("group.goal")}</dt>
            <dd className="text-xl font-bold">{group.goalPence ? formatPounds(group.goalPence) : t("group.noGoal")}</dd>
          </div>
          <div className="rounded-xl bg-white/10 p-4">
            <dt className="text-sm text-lime">{t("group.members")}</dt>
            <dd className="text-xl font-bold">{members.length}</dd>
          </div>
          <div className="rounded-xl bg-white/10 p-4">
            <dt className="text-sm text-lime">{t("group.freeUntil")}</dt>
            <dd className="text-xl font-bold">{day(group.freeUntil)}</dd>
          </div>
        </dl>
      </section>

      {!twoStepOn && (
        <Alert>
          {t("group.twoStepOff")}{" "}
          <Link href="/account/security" className="font-semibold underline">
            {t("group.openSecurity")}
          </Link>
        </Alert>
      )}

      {isOdayga && loaded.feeDue ? (
        <FeeSection groupId={group.id} paid={paid} />
      ) : (
        <BillingSection groupId={group.id} access={me.access} paid={paid} />
      )}

      <Link
        href={`/groups/${group.id}/chat`}
        className="flex min-h-14 items-center justify-between rounded-2xl border-2 border-deep bg-white p-4 text-lg font-bold text-deep hover:bg-soft"
      >
        <span>{t("group.chat")}</span>
        <span className={unread ? "rounded-full bg-deep px-3 py-1 text-white" : "font-normal text-mute"}>
          {unread ? t("group.newCount", { n: unread }) : t("group.open")}
        </span>
      </Link>

      {/* Two columns on desktop: money on the left, people and settings on the right. One column on phones. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="grid gap-6">
          <MoneySection viewer={viewer} loaded={loaded} />
        </div>

        <aside className="grid gap-6">
          {isOdayga && !loaded.feeDue && (
            <section id="invite" className="grid gap-3 rounded-2xl border border-line p-6 scroll-mt-20">
              <h2 className="text-xl font-bold">{t("group.inviteTitle")}</h2>
              <p className="text-mute">{t("group.inviteText")}</p>
              <InviteBox
                groupId={group.id}
                link={invite ? `${base}/join/${invite.token}` : null}
                expires={invite ? day(invite.expiresAt) : null}
                uses={invite?.uses ?? 0}
              />
            </section>
          )}

          <section id="members" className="grid gap-3 rounded-2xl border border-line p-6 scroll-mt-20">
            <h2 className="text-xl font-bold">{t("group.membersTitle", { n: members.length })}</h2>
            <ul className="grid gap-2">
              {members.map((m) => (
                <li key={m.membershipId} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-soft p-3">
                  <Avatar name={memberName(m.name)} image={m.image} size={36} />
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {memberName(m.name)}
                      {m.userId === viewer.id && <span className="font-normal text-mute"> {t("group.you")}</span>}
                    </p>
                    <p className="text-sm text-mute">{t("group.joined", { role: roleName(m.role), date: day(m.joinedAt) })}</p>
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

          {isOdayga ? (
            <details id="details" className="group rounded-2xl border border-line p-6 scroll-mt-20">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between text-xl font-bold list-none">
                {t("group.detailsTitle")}
                <span aria-hidden className="text-mute group-open:hidden">+</span>
                <span aria-hidden className="hidden text-mute group-open:inline">−</span>
              </summary>
              <div className="mt-4">
                <GroupDetailsForm
                  groupId={group.id}
                  initial={{ name: group.name, purpose: group.purpose, goal: group.goalPence ? (group.goalPence / 100).toFixed(2) : "" }}
                />
              </div>
            </details>
          ) : (
            <section className="grid gap-3 rounded-2xl border border-line p-6">
              <h2 className="text-xl font-bold">{t("group.leaveTitle")}</h2>
              <LeaveGroup groupId={group.id} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
