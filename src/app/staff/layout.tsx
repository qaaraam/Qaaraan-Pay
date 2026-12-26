import { SignedInShell } from "@/components/app-nav";
import { requireStaff } from "@/lib/dal";
import { can } from "@/lib/roles";

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const viewer = await requireStaff("staff.area");
  return (
    <SignedInShell viewer={viewer}>
      <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-line pb-4">
        <a href="/staff" className="rounded-lg px-3 py-2 font-semibold hover:bg-soft">
          Accounts
        </a>
        <a href="/staff/email-test" className="rounded-lg px-3 py-2 font-semibold hover:bg-soft">
          Test email
        </a>
        {can(viewer.role, "notice.send") && (
          <a href="/staff/notice" className="rounded-lg px-3 py-2 font-semibold hover:bg-soft">
            Send a notice
          </a>
        )}
        {can(viewer.role, "audit.view") && (
          <a href="/staff/audit" className="rounded-lg px-3 py-2 font-semibold hover:bg-soft">
            Access log
          </a>
        )}
        <span className="ms-auto text-sm text-mute">Staff see accounts, security and payment status only. Group records and chat stay private.</span>
      </div>
      {children}
    </SignedInShell>
  );
}
