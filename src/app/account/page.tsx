import type { Metadata } from "next";
import { Alert, ButtonLink } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { setChatEmailsAction } from "./email-actions";
import { isOdaygaSomewhere, myGroups } from "@/lib/groups";
import { ROLE_LABEL, isStaff } from "@/lib/roles";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const viewer = await requireViewer();
  const [groups, runsGroup, prefs] = await Promise.all([
    myGroups(viewer),
    isOdaygaSomewhere(viewer.id),
    db.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { chatEmails: true } }),
  ]);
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

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Emails</h2>
        <p className="text-mute">
          We always email you about sign-in, payments and your proofs. Emails never include your group&apos;s money or messages, only a
          link to see them here.
        </p>
        <form action={setChatEmailsAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="on" value={prefs.chatEmails ? "0" : "1"} />
          <p className="font-semibold">Daily email when there are new chat messages: {prefs.chatEmails ? "on" : "off"}</p>
          <button type="submit" className="min-h-11 rounded-lg border border-mute/50 px-3 py-2 font-semibold">
            {prefs.chatEmails ? "Switch off" : "Switch on"}
          </button>
        </form>
      </section>

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Your data</h2>
        <p className="text-mute">Get a copy of everything Qaaraan Pay holds about you, or close your account.</p>
        <div className="flex flex-wrap gap-3">
          <a href="/account/data" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 py-2 font-semibold hover:bg-soft">
            Download my data
          </a>
          <ButtonLink href="/account/close" variant="plain">
            Close my account
          </ButtonLink>
        </div>
      </section>

      {isStaff(viewer.role) && viewer.twoFactorEnabled && (
        <ButtonLink href="/staff" className="justify-self-start">
          Open staff screens
        </ButtonLink>
      )}
    </div>
  );
}
