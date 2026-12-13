import { AppShell, NavLink } from "@/components/ui";
import { SignOutButton } from "@/components/sign-out-button";
import type { Viewer } from "@/lib/dal";
import { isStaff } from "@/lib/roles";

export function SignedInShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  return (
    <AppShell
      nav={
        <>
          <NavLink href="/account">Account</NavLink>
          <NavLink href="/account/security">Security</NavLink>
          {isStaff(viewer.role) && <NavLink href="/staff">Staff</NavLink>}
          <SignOutButton />
        </>
      }
    >
      {children}
    </AppShell>
  );
}
