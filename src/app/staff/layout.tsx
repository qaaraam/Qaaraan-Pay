import { requireStaff } from "@/lib/dal";
import { allowed, roleName, type Permission } from "@/lib/roles";
import { StaffShell, type StaffLink } from "./staff-shell";

const LINKS: (StaffLink & { needs: Permission })[] = [
  { section: "Main", href: "/staff", label: "Home", icon: "home", bar: "Home", needs: "staff.area" },
  { section: "Main", href: "/staff/groups", label: "Groups", icon: "groups", bar: "Groups", needs: "groups.view" },
  { section: "Main", href: "/staff/accounts", label: "Accounts", icon: "accounts", bar: "Accounts", needs: "accounts.list" },
  { section: "Main", href: "/staff/money", label: "Money", icon: "money", bar: "Money", needs: "money.view" },
  { section: "Main", href: "/staff/audit", label: "Access log", icon: "log", bar: "Log", needs: "audit.view" },
  { section: "More", href: "/staff/team", label: "Staff and roles", icon: "roles", needs: "staff.manage" },
  { section: "More", href: "/staff/notice", label: "Send a notice", icon: "bell", needs: "notice.send" },
  { section: "More", href: "/staff/email-test", label: "Test email", icon: "email", needs: "staff.area" },
];

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const viewer = await requireStaff("staff.area");
  const links = LINKS.filter((l) => allowed(viewer, l.needs)).map(({ section, href, label, icon, bar }) => ({ section, href, label, icon, bar }));
  return (
    <StaffShell role={viewer.role} title={roleName(viewer)} email={viewer.email} links={links}>
      {children}
    </StaffShell>
  );
}
