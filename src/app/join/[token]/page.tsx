import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { AuthShell, ButtonLink } from "@/components/ui";
import { JoinForm } from "@/app/groups/group-forms";
import { getViewer } from "@/lib/dal";
import { readInvite } from "@/lib/groups";
import { rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("join.title"), robots: { index: false, follow: false } };
}

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const t = await getT();
  const viewer = await getViewer();
  const invite = await readInvite(viewer, token);
  const here = `/join/${token}`;

  if (invite.state === "member") redirect(`/groups/${invite.groupId}`);

  if (invite.state === "bad") {
    return (
      <AuthShell title={t("join.badTitle")}>
        <p className="text-lg">{t("join.badText")}</p>
      </AuthShell>
    );
  }

  // Nothing about the group shows until the person it was made for is signed in with that email.
  if (invite.state === "signIn") {
    return (
      <AuthShell title={t("join.forYouTitle")}>
        <div className="grid gap-3">
          <p className="text-lg">{rich(t("join.onlyFor"), { email: <b className="break-all">{invite.hint}</b> })}</p>
          <p className="text-mute">{t("join.first")}</p>
          <ButtonLink href={`/sign-up?next=${encodeURIComponent(here)}`}>{t("common.createAccount")}</ButtonLink>
          <ButtonLink href={`/sign-in?next=${encodeURIComponent(here)}`} variant="plain">
            {t("common.signIn")}
          </ButtonLink>
        </div>
      </AuthShell>
    );
  }

  if (invite.state === "otherEmail") {
    return (
      <AuthShell title={t("join.otherTitle")}>
        <div className="grid gap-3">
          <p className="text-lg">{rich(t("join.onlyFor"), { email: <b className="break-all">{invite.hint}</b> })}</p>
          <p>{rich(t("join.signedInAs"), { email: <b className="break-all">{viewer?.email}</b> })}</p>
          <p className="text-mute">{t("join.otherHelp")}</p>
          <SignOutButton to={here} label={t("join.switch")} className="min-h-12 rounded-full bg-brand px-6 py-2 font-bold text-white hover:bg-brand-2" />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t("join.joinGroup", { group: invite.groupName })}>
      <p className="mb-6 text-lg">
        {invite.odaygaName ? <>{rich(t("join.invited"), { name: <b>{invite.odaygaName}</b> })} </> : null}
        {invite.memberCount === 1 ? t("join.countOne") : t("join.countMany", { n: invite.memberCount })}
      </p>
      <JoinForm token={token} groupName={invite.groupName} />
    </AuthShell>
  );
}
