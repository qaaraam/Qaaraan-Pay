import type { Metadata } from "next";
import { Alert, ButtonLink } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { isOdaygaSomewhere, myGroups } from "@/lib/groups";
import { ROLE_LABEL, isStaff } from "@/lib/roles";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const viewer = await requireViewer();
  const [groups, runsGroup] = await Promise.all([myGroups(viewer), isOdaygaSomewhere(viewer.id)]);
  return (
    <div className="grid gap-6">
      <h1 className="text-4xl leading-tight font-bold">Hello, {viewer.name}</h1>

      {!viewer.twoFactorEnabled && (
        <Alert tone={isStaff(viewer.role) ? "bad" : "info"}>
          {isStaff(viewer.role)
            ? "Staff must switch on two-step login before the staff screens open."
            : "Protect your account with two-step login. It takes two minutes."}{" "}
          <a href="/account/security" className="font-semibold underline">
            Switch it on
          </a>
        </Alert>
      )}

      <dl className="grid gap-4 rounded-2xl bg-soft p-6 sm:grid-cols-3">
        {[
          ["Email", viewer.email],
          ["Two-step login", viewer.twoFactorEnabled ? "On" : "Off"],
          ["Account type", ROLE_LABEL[viewer.role]],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-mute">{label}</dt>
            <dd className="text-lg font-semibold break-all">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="grid gap-4 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{groups.length === 1 ? "Your group" : "Your groups"}</h2>
        {groups.length ? (
          <ul className="grid gap-3">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`/groups/${g.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3 hover:bg-lime">
                  <span className="text-lg font-semibold break-words">{g.name}</span>
                  <span className="shrink-0 text-sm text-mute">{g.role === "ODAYGA" ? "Odayga" : "Member"} →</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mute">You are not in a group yet. To join one, open the invite link your odayga sent you.</p>
        )}
        {!runsGroup && (
          <ButtonLink href="/groups/new" variant="plain" className="justify-self-start">
            Open a group as odayga
          </ButtonLink>
        )}
      </section>

      {isStaff(viewer.role) && viewer.twoFactorEnabled && (
        <ButtonLink href="/staff" className="justify-self-start">
          Open staff screens
        </ButtonLink>
      )}
    </div>
  );
}
