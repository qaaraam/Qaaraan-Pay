import { GetAppCard } from "@/components/install-app";
import { NotificationsCard } from "@/components/notifications";
import { pushPublicKey } from "@/lib/push";
import type { Metadata } from "next";
import { Alert, Avatar, ButtonLink } from "@/components/ui";
import { SignOutButton } from "@/components/sign-out-button";
import { requireViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { setChatEmailsAction } from "./email-actions";
import { AvatarUpload } from "./profile-forms";
import { isOdaygaSomewhere, myGroups } from "@/lib/groups";
import { isStaff } from "@/lib/roles";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("account.title") };
}

export default async function AccountPage() {
  const viewer = await requireViewer();
  const t = await getT();
  const [groups, runsGroup, prefs] = await Promise.all([
    myGroups(viewer),
    isOdaygaSomewhere(viewer.id),
    db.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { chatEmails: true } }),
  ]);
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <section className="grid gap-4 rounded-3xl bg-deep bg-[radial-gradient(circle_at_100%_0%,var(--color-brand),transparent_60%)] p-6 text-white shadow-xl">
        <div className="flex items-center gap-4">
          <span className="rounded-full ring-2 ring-lime">
            <Avatar name={viewer.name} image={viewer.image} size={64} />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-extrabold tracking-tight break-words sm:text-3xl">{t("account.hello", { name: viewer.name })}</h1>
            <p className="break-all text-white/75">{viewer.email}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          {[
            [t("account.twoStep"), viewer.twoFactorEnabled ? t("account.on") : t("account.off")],
            [t("account.type"), viewer.customRole?.name ?? t(`role.${viewer.role}`)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
              <dt className="text-sm text-white/75">{label}</dt>
              <dd className="text-lg font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {isStaff(viewer) && (
        <ButtonLink href="/staff">{t("account.staff", { role: viewer.customRole?.name ?? t(`role.${viewer.role}`) })}</ButtonLink>
      )}

      {/* Shortcuts to the other places, so nobody has to hunt for them. */}
      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["/account/security", t("nav.security"), "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4"],
          ["/", t("nav.website"), "M4 11l8-7 8 7v9h-5v-6H9v6H4z"],
          ["/help", t("nav.help"), "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.7M12 16.5v.5"],
          ["/account/feedback", t("nav.feedback"), "M4 5h16v11H9l-5 4zM8 9h8M8 12h5"],
        ].map(([href, label, icon]) => (
          <a key={href} href={href} className="grid min-h-24 content-start justify-items-center gap-2 rounded-3xl border border-line bg-white p-3 text-center text-sm font-bold text-deep shadow-sm hover:shadow-lg">
            <span className="grid size-11 place-items-center rounded-full bg-soft text-brand">
              <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current stroke-[1.8]" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
              </svg>
            </span>
            {label}
          </a>
        ))}
      </nav>

      <GetAppCard />
      <NotificationsCard publicKey={pushPublicKey()} />

      {!viewer.twoFactorEnabled && (
        <Alert tone="info">
          {t("account.protect")}{" "}
          <a href="/account/security" className="font-semibold underline">
            {t("account.switchItOn")}
          </a>
        </Alert>
      )}

      <section className="grid gap-4 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold tracking-tight text-deep">{groups.length === 1 ? t("account.yourGroup") : t("account.yourGroups")}</h2>
        {groups.length ? (
          <ul className="grid gap-3">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`/groups/${g.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border-l-4 border-coral bg-soft px-4 py-4 hover:bg-lime">
                  <span className="text-lg font-semibold break-words">{g.name}</span>
                  <span className={`shrink-0 text-sm ${g.stopped ? "font-bold text-bad" : "text-mute"}`}>{g.stopped ? t("stop.label") : g.role === "ODAYGA" ? t("role.odayga") : t("role.member")} →</span>
                </a>
                {/* Only the person who runs the group has its details to change. */}
                {g.role === "ODAYGA" && !g.stopped && (
                  <a href={`/groups/${g.id}?view=details`} className="mt-2 flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-line px-4 font-semibold text-deep hover:bg-soft">
                    <span>{t("group.detailsTitle")}</span>
                    <span aria-hidden>→</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mute">{t("account.noGroup")}</p>
        )}
        {!runsGroup && (
          <ButtonLink href="/groups/new" variant="plain" className="justify-self-start">
            {t("account.openGroup")}
          </ButtonLink>
        )}
      </section>

      <section className="grid gap-3 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold tracking-tight text-deep">{t("profile.title")}</h2>
        <p className="text-mute">{t("profile.hint")}</p>
        <AvatarUpload name={viewer.name} image={viewer.image ?? null} />
      </section>

      <section className="grid gap-3 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold tracking-tight text-deep">{t("account.emailsTitle")}</h2>
        <p className="text-mute">{t("account.emailsText")}</p>
        <form action={setChatEmailsAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="on" value={prefs.chatEmails ? "0" : "1"} />
          <p className="font-semibold">{prefs.chatEmails ? t("account.chatEmailsOn") : t("account.chatEmailsOff")}</p>
          <button type="submit" className="min-h-11 rounded-full border border-mute/50 px-5 py-2 font-bold">
            {prefs.chatEmails ? t("account.switchOff") : t("account.switchOn")}
          </button>
        </form>
      </section>

      <section className="grid gap-3 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold tracking-tight text-deep">{t("account.dataTitle")}</h2>
        <p className="text-mute">{t("account.dataText")}</p>
        <div className="flex flex-wrap gap-3">
          <a href="/account/data" className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-6 py-2 font-bold hover:bg-soft">
            {t("account.download")}
          </a>
          <ButtonLink href="/account/close" variant="plain">
            {t("account.close")}
          </ButtonLink>
        </div>
      </section>

      {/* Phones have no side menu, so sign out lives here. Computers have it in the sidebar. */}
      <SignOutButton className="flex min-h-12 items-center justify-center rounded-full border border-line bg-white px-6 font-bold text-deep lg:hidden" />
    </div>
  );
}
