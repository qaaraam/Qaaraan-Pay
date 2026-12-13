import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, ButtonLink } from "@/components/ui";
import { JoinForm } from "@/app/groups/group-forms";
import { getViewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { previewInvite } from "@/lib/groups";

export const metadata: Metadata = { title: "Join a group", robots: { index: false, follow: false } };

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const invite = await previewInvite(token);

  if (!invite) {
    return (
      <AuthShell title="This link does not work">
        <p className="text-lg">The invite link has expired or was replaced. Ask your group&apos;s odayga for a new one.</p>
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
    <AuthShell title={`Join ${invite.groupName}`}>
      <p className="mb-6 text-lg">
        {invite.odaygaName ? (
          <>
            <b>{invite.odaygaName}</b> invited you to save together.{" "}
          </>
        ) : null}
        The group has {invite.memberCount} {invite.memberCount === 1 ? "member" : "members"}. Everyone sees every payment in and out.
      </p>
      {viewer ? (
        <JoinForm token={token} groupName={invite.groupName} />
      ) : (
        <div className="grid gap-3">
          <p className="text-mute">First create an account, or sign in if you already have one. Then you come back here to join.</p>
          <ButtonLink href={`/sign-up?next=${encodeURIComponent(here)}`}>Create an account</ButtonLink>
          <ButtonLink href={`/sign-in?next=${encodeURIComponent(here)}`} variant="plain">
            Sign in
          </ButtonLink>
        </div>
      )}
    </AuthShell>
  );
}
