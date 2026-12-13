import type { Metadata } from "next";
import { Alert, ButtonLink } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { ROLE_LABEL, isStaff } from "@/lib/roles";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const viewer = await requireViewer();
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

      <section className="rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">Your group</h2>
        <p className="mt-2 text-mute">Opening a group and joining by invite link come in the next part of the build.</p>
      </section>

      {isStaff(viewer.role) && viewer.twoFactorEnabled && (
        <ButtonLink href="/staff" className="justify-self-start">
          Open staff screens
        </ButtonLink>
      )}
    </div>
  );
}
