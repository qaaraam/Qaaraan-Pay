import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/dal";
import { allowed } from "@/lib/roles";
import { staffGroup, type GroupState } from "@/lib/staff-groups";
import { Card, day, Pill, StatePill } from "../../parts";
import { HeadChangeButtons, MoveForm, NewHeadForm } from "../../staff-forms";

export const metadata: Metadata = { title: "Group" };

export default async function StaffGroupPage({ params }: PageProps<"/staff/groups/[groupId]">) {
  const viewer = await requireStaff("groups.view");
  const { groupId } = await params;
  const group = await staffGroup(viewer, groupId);
  if (!group) notFound();
  const canSuspend = allowed(viewer, "groups.suspend");
  const canRemove = allowed(viewer, "groups.remove");
  const canHead = allowed(viewer, "groups.head");
  const buttons = (state: GroupState) => ({
    suspend: canSuspend && state === "open",
    remove: canRemove && state !== "removed",
    restore: (state === "suspended" && canSuspend) || (state === "removed" && canRemove),
    back: state === "removed",
  });

  return (
    <div className="grid gap-5">
      <Link href="/staff/groups" className="inline-flex min-h-11 items-center font-semibold underline">← All groups</Link>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">Group {group.code}</h1>
          <StatePill state={group.state} />
          <Pill tone={group.payment.tone}>{group.payment.text}</Pill>
        </div>
        <dl className="grid gap-x-6 gap-y-2 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Group head", group.headEmail],
            ["Opened", day(group.opened)],
            ["£10 fee", group.fee],
            ["People", String(group.people)],
          ].map(([k, v]) => (
            <div key={k}><dt className="text-sm text-mute">{k}</dt><dd className="font-semibold break-all">{v}</dd></div>
          ))}
        </dl>
        {group.since && <p className="rounded-xl bg-bad-soft p-3 text-bad">{group.state === "removed" ? "Removed" : "Suspended"} on {day(group.since)}. Reason: {group.reason}</p>}
        {group.headChange && (
          <div className="grid gap-3 rounded-xl border-2 border-brand bg-soft p-4">
            <p className="font-bold">New group head: {group.headChange.member}</p>
            <p>{group.headChange.ready ? "The 7 days are over and the head did not answer." : `The head has until ${day(group.headChange.from)} to answer.`}</p>
            {canHead && <HeadChangeButtons groupId={group.id} ready={group.headChange.ready} />}
          </div>
        )}
        {(canSuspend || canRemove) && <MoveForm groupId={group.id} what="group" can={buttons(group.state)} />}
      </Card>

      <Card title="Members">
        <p className="text-mute">Names are private to the group. Each member is shown by their payment reference, which they see in the app under &quot;I paid in&quot;.</p>
        <ul className="-mx-4 divide-y divide-line border-t border-line sm:-mx-5">
          {group.members.map((m) => (
            <li key={m.id} className="grid gap-3 px-4 py-3 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span className="me-auto">
                  <span className="block font-bold">{m.reference}{m.head && " (group head)"}</span>
                  <span className="block text-sm text-mute">Joined {day(m.joined)}</span>
                </span>
                {m.state !== "removed" && <Pill tone={m.payment.tone}>{m.payment.text}</Pill>}
                {m.state !== "open" && <StatePill state={m.state} />}
              </div>
              {m.state !== "open" && <p className="text-sm text-bad lg:col-start-1">Reason: {m.reason}</p>}
              {!m.head && group.state !== "removed" && (canSuspend || canRemove) && <MoveForm groupId={group.id} membershipId={m.id} what="member" can={buttons(m.state)} />}
              {!m.head && m.state === "open" && group.state === "open" && !group.headChange && canHead && <div className="grid lg:col-span-2"><NewHeadForm groupId={group.id} membershipId={m.id} member={m.reference} /></div>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
