import type { Metadata } from "next";
import { Alert, ButtonLink } from "@/components/ui";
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
    <div className="grid gap-6">
      <h1 className="text-4xl leading-tight font-bold">{t("account.hello", { name: viewer.name })}</h1>

      {!viewer.twoFactorEnabled && (
        <Alert tone={isStaff(viewer.role) ? "bad" : "info"}>
          {isStaff(viewer.role) ? t("account.staffNeed2fa") : t("account.protect")}{" "}
          <a href="/account/security" className="font-semibold underline">
            {t("account.switchItOn")}
          </a>
        </Alert>
      )}

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{t("profile.title")}</h2>
        <p className="text-mute">{t("profile.hint")}</p>
        <AvatarUpload name={viewer.name} image={viewer.image ?? null} />
      </section>

      <dl className="grid gap-4 rounded-2xl bg-soft p-6 sm:grid-cols-3">
        {[
          [t("common.email"), viewer.email],
          [t("account.twoStep"), viewer.twoFactorEnabled ? t("account.on") : t("account.off")],
          [t("account.type"), t(`role.${viewer.role}`)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-mute">{label}</dt>
            <dd className="text-lg font-semibold break-all">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="grid gap-4 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{groups.length === 1 ? t("account.yourGroup") : t("account.yourGroups")}</h2>
        {groups.length ? (
          <ul className="grid gap-3">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`/groups/${g.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3 hover:bg-lime">
                  <span className="text-lg font-semibold break-words">{g.name}</span>
                  <span className="shrink-0 text-sm text-mute">{g.role === "ODAYGA" ? t("role.odayga") : t("role.member")} →</span>
                </a>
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

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{t("account.emailsTitle")}</h2>
        <p className="text-mute">{t("account.emailsText")}</p>
        <form action={setChatEmailsAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="on" value={prefs.chatEmails ? "0" : "1"} />
          <p className="font-semibold">{prefs.chatEmails ? t("account.chatEmailsOn") : t("account.chatEmailsOff")}</p>
          <button type="submit" className="min-h-11 rounded-lg border border-mute/50 px-3 py-2 font-semibold">
            {prefs.chatEmails ? t("account.switchOff") : t("account.switchOn")}
          </button>
        </form>
      </section>

      <section className="grid gap-3 rounded-2xl border border-line p-6">
        <h2 className="text-2xl font-bold">{t("account.dataTitle")}</h2>
        <p className="text-mute">{t("account.dataText")}</p>
        <div className="flex flex-wrap gap-3">
          <a href="/account/data" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 py-2 font-semibold hover:bg-soft">
            {t("account.download")}
          </a>
          <ButtonLink href="/account/close" variant="plain">
            {t("account.close")}
          </ButtonLink>
        </div>
      </section>

      {isStaff(viewer.role) && viewer.twoFactorEnabled && (
        <ButtonLink href="/staff" className="justify-self-start">
          {t("account.staff")}
        </ButtonLink>
      )}
    </div>
  );
}
