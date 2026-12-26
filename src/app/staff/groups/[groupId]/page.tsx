import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/dal";
import { allowed } from "@/lib/roles";
import { staffGroup, type GroupState } from "@/lib/staff-groups";
import { Card, day, Empty, Pill, SearchBox, StatePill } from "../../parts";
import { DeleteAccountForm, HeadChangeButtons, MoveForm, NewHeadForm } from "../../staff-forms";

export const metadata: Metadata = { title: "Group" };

export default async function StaffGroupPage({ params, searchParams }: PageProps<"/staff/groups/[groupId]">) {
  const viewer = await requireStaff("groups.view");
  const { groupId } = await params;
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const group = await staffGroup(viewer, groupId);
  if (!group) notFound();
  const members = group.members.filter((m) => `${m.name ?? ""} ${m.reference}`.toLowerCase().includes(search.toLowerCase()));
  const names = allowed(viewer, "groups.names");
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
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{group.name ?? `Group ${group.code}`}</h1>
          <StatePill state={group.state} />
          <Pill tone={group.payment.tone}>{group.payment.text}</Pill>
        </div>
        <dl className="grid gap-x-6 gap-y-2 grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4">
          {[
            ...(group.name ? [["Group code", group.code]] : []),
            ["Group head", group.headEmail],
            ["Opened", day(group.opened)],
            ["£10 fee", group.fee],
            ["People", String(group.people)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0"><dt className="text-sm text-mute">{k}</dt><dd className="font-semibold break-all">{v}</dd></div>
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

      <Card title={`Members (${group.members.length})`}>
        <SearchBox label={names ? "Name or reference" : "Payment reference"} value={search} />
        {!names && <p className="text-sm text-mute">Members are shown by payment reference. Names are private to the group.</p>}
        <ul className="-mx-4 divide-y divide-line border-t border-line sm:-mx-5">
          {members.map((m) => (
            <li key={m.id} className="grid gap-2 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="me-auto">
                  <span className="block font-bold">{m.name ?? m.reference}{m.head && " (group head)"}</span>
                  <span className="block text-sm text-mute">{m.name && `${m.reference} · `}Joined {day(m.joined)}</span>
                </span>
                {m.state !== "removed" && <Pill tone={m.payment.tone}>{m.payment.text}</Pill>}
                {m.state !== "open" && <StatePill state={m.state} />}
              </div>
              {m.state !== "open" && <p className="text-sm text-bad">Reason: {m.reason}</p>}
              {!m.head && ((group.state !== "removed" && (canSuspend || canRemove)) || canHead || m.userId) && (
                <details>
                  <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line px-4 font-semibold hover:bg-soft">Manage</summary>
                  <div className="mt-3 grid gap-3">
                    {group.state !== "removed" && (canSuspend || canRemove) && <MoveForm groupId={group.id} membershipId={m.id} what="member" can={buttons(m.state)} />}
                    {m.state === "open" && group.state === "open" && !group.headChange && canHead && <NewHeadForm groupId={group.id} membershipId={m.id} member={m.name ?? m.reference} />}
                    {m.userId && <DeleteAccountForm userId={m.userId} who={m.name ? `${m.name} (${m.reference})` : m.reference} button="Delete account…" />}
                  </div>
                </details>
              )}
            </li>
          ))}
          {!members.length && <li><Empty>Nobody found.</Empty></li>}
        </ul>
      </Card>
    </div>
  );
}
