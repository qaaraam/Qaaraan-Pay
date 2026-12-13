import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, ButtonLink } from "@/components/ui";
import { JoinForm } from "@/app/groups/group-forms";
import { getViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { previewInvite } from "@/lib/groups";
import { rich } from "@/i18n/rich";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("join.title"), robots: { index: false, follow: false } };
}

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const t = await getT();
  const invite = await previewInvite(token);

  if (!invite) {
    return (
      <AuthShell title={t("join.badTitle")}>
        <p className="text-lg">{t("join.badText")}</p>
      </AuthShell>
    );
  }

  const viewer = await getViewer();
  const here = `/join/${token}`;

  if (viewer) {
    const already = await db.membership.findUnique({
      where: { groupId_userId: { groupId: invite.groupId, userId: viewer.id } },
      select: { status: true },
    });
    if (already?.status === "ACTIVE") redirect(`/groups/${invite.groupId}`);
  }

  return (
    <AuthShell title={t("join.joinGroup", { group: invite.groupName })}>
      <p className="mb-6 text-lg">
        {invite.odaygaName ? <>{rich(t("join.invited"), { name: <b>{invite.odaygaName}</b> })} </> : null}
        {invite.memberCount === 1 ? t("join.countOne") : t("join.countMany", { n: invite.memberCount })}
      </p>
      {viewer ? (
        <JoinForm token={token} groupName={invite.groupName} />
      ) : (
        <div className="grid gap-3">
          <p className="text-mute">{t("join.first")}</p>
          <ButtonLink href={`/sign-up?next=${encodeURIComponent(here)}`}>{t("common.createAccount")}</ButtonLink>
          <ButtonLink href={`/sign-in?next=${encodeURIComponent(here)}`} variant="plain">
            {t("common.signIn")}
          </ButtonLink>
        </div>
      )}
    </AuthShell>
  );
}
