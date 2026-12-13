import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { Alert } from "@/components/ui";
import { activeInvite, formatPounds, loadGroup, pausedIn } from "@/lib/groups";
import { BillingSection, FeeSection } from "./billing-section";
import Link from "next/link";
import { unreadCount } from "@/lib/chat";
import { PayButton } from "../billing-forms";
import { siteUrl } from "@/lib/site-url";
import { MoneySection } from "./money-section";
import { GroupDetailsForm, InviteBox, LeaveGroup, MemberActions } from "../group-forms";

export const metadata: Metadata = { title: "Your group" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[groupId]">) {
  const viewer = await requireViewer();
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
        <p className="text-lg">
          Your access is paused because the £1 a month was not paid. Your payments and records in the group are kept. Pay to see the group
          again.
        </p>
        <PayButton groupId={groupId} kind="monthly" label="Pay £1 a month" />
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

  return (
    <div className="grid gap-8">
      <section className="rounded-2xl bg-deep p-6 text-white">
        <p className="text-lime">{isOdayga ? "You are the odayga" : "You are a member"}</p>
        <h1 className="mt-1 text-4xl leading-tight font-bold break-words">{group.name}</h1>
        {group.purpose && <p className="mt-2 text-lg text-lime">{group.purpose}</p>}
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-lime">Goal</dt>
            <dd className="text-2xl font-bold">{group.goalPence ? formatPounds(group.goalPence) : "No fixed goal"}</dd>
          </div>
          <div>
            <dt className="text-lime">Members</dt>
            <dd className="text-2xl font-bold">{members.length}</dd>
          </div>
          <div>
            <dt className="text-lime">Free until</dt>
            <dd className="text-2xl font-bold">{day(group.freeUntil)}</dd>
          </div>
        </dl>
      </section>

      {!twoStepOn && (
        <Alert>
          Two-step login is off, so you cannot manage the group until you switch it back on.{" "}
          <Link href="/account/security" className="font-semibold underline">
            Open Security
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
        className="flex min-h-14 items-center justify-between rounded-2xl border-2 border-deep p-4 text-lg font-bold text-deep"
      >
        <span>Group chat</span>
        <span className={unread ? "rounded-full bg-deep px-3 py-1 text-white" : "font-normal text-mute"}>
          {unread ? `${unread} new` : "Open →"}
        </span>
      </Link>

      <MoneySection viewer={viewer} loaded={loaded} />

      {isOdayga && !loaded.feeDue && (
        <section className="grid gap-3 rounded-2xl border border-line p-6">
          <h2 className="text-2xl font-bold">Invite people</h2>
          <p className="text-mute">Send this link to the people in your group, for example on WhatsApp. They create an account and join.</p>
          <InviteBox
            groupId={group.id}
            link={invite ? `${base}/join/${invite.token}` : null}
            expires={invite ? day(invite.expiresAt) : null}
            uses={invite?.uses ?? 0}
          />
        </section>
      )}

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Members ({members.length})</h2>
        <ul className="grid gap-3">
          {members.map((m) => (
            <li key={m.membershipId} className="grid gap-3 rounded-xl bg-soft p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <p className="text-lg font-semibold break-words">
                  {m.name}
                  {m.userId === viewer.id && <span className="font-normal text-mute"> (you)</span>}
                </p>
                <p className="text-sm text-mute">
                  {m.role === "ODAYGA" ? "Odayga" : "Member"} · joined {day(m.joinedAt)}
                </p>
              </div>
              {isOdayga && m.role === "MEMBER" && <MemberActions groupId={group.id} membershipId={m.membershipId} name={m.name} />}
            </li>
          ))}
        </ul>
      </section>

      {isOdayga ? (
        <section className="grid gap-3 rounded-2xl border border-line p-6">
          <h2 className="text-2xl font-bold">Group details</h2>
          <GroupDetailsForm
            groupId={group.id}
            initial={{ name: group.name, purpose: group.purpose, goal: group.goalPence ? (group.goalPence / 100).toFixed(2) : "" }}
          />
        </section>
      ) : (
        <section className="grid gap-3 rounded-2xl border border-line p-6">
          <h2 className="text-2xl font-bold">Leave the group</h2>
          <LeaveGroup groupId={group.id} />
        </section>
      )}
    </div>
  );
}
