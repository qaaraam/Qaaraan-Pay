import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { activeInvite, formatPounds, loadGroup } from "@/lib/groups";
import { siteUrl } from "@/lib/site-url";
import { GroupDetailsForm, InviteBox, LeaveGroup, MemberActions } from "../group-forms";

export const metadata: Metadata = { title: "Your group" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export default async function GroupPage({ params }: PageProps<"/groups/[groupId]">) {
  const viewer = await requireViewer();
  const { groupId } = await params;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) notFound();

  const { group, members, me, cipher } = loaded;
  const isOdayga = me.role === "ODAYGA";
  const invite = isOdayga ? await activeInvite(group.id, cipher) : null;
  const base = await siteUrl();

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

      <section className="rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Money in and out</h2>
        <p className="mt-2 text-mute">
          The statement, proof of payment and bank statement upload come in the next part of the build.
        </p>
      </section>

      {isOdayga && (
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
