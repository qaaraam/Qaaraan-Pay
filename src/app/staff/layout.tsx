import { requireStaff } from "@/lib/dal";
import { allowed, roleName, type Permission } from "@/lib/roles";
import { StaffShell, type StaffLink } from "./staff-shell";

const LINKS: (StaffLink & { needs: Permission })[] = [
  { section: "Overview", href: "/staff", label: "Home", icon: "home", needs: "staff.area" },
  { section: "Overview", href: "/staff/money", label: "Money", icon: "money", needs: "money.view" },
  { section: "Manage", href: "/staff/groups", label: "Groups", icon: "groups", needs: "groups.view" },
  { section: "Manage", href: "/staff/accounts", label: "Accounts", icon: "accounts", needs: "accounts.list" },
  { section: "Manage", href: "/staff/team", label: "Staff and roles", icon: "roles", needs: "staff.manage" },
  { section: "Manage", href: "/staff/notice", label: "Send a notice", icon: "bell", needs: "notice.send" },
  { section: "Checks", href: "/staff/audit", label: "Access log", icon: "log", needs: "audit.view" },
  { section: "Checks", href: "/staff/email-test", label: "Test email", icon: "email", needs: "staff.area" },
];

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const viewer = await requireStaff("staff.area");
  const links = LINKS.filter((l) => allowed(viewer, l.needs)).map(({ section, href, label, icon }) => ({ section, href, label, icon }));
  return (
    <StaffShell role={viewer.role} title={roleName(viewer)} email={viewer.email} links={links}>
      {children}
    </StaffShell>
  );
}
