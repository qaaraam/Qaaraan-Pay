import { AppShell, NavLink } from "@/components/ui";
import { SignOutButton } from "@/components/sign-out-button";
import type { Viewer } from "@/lib/dal";
import { isStaff } from "@/lib/roles";
import { getT } from "@/i18n/server";

export async function SignedInShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const t = await getT();
  return (
    <AppShell
      nav={
        <>
          <NavLink href="/account">{t("nav.account")}</NavLink>
          <NavLink href="/account/security">{t("nav.security")}</NavLink>
          {isStaff(viewer.role) && <NavLink href="/staff">{t("nav.staff")}</NavLink>}
          <SignOutButton />
        </>
      }
    >
      {children}
    </AppShell>
  );
}
