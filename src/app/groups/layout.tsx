import { SignedInShell } from "@/components/app-nav";
import { requireViewer } from "@/lib/dal";

export default async function GroupsLayout({ children }: LayoutProps<"/groups">) {
  const viewer = await requireViewer();
  return <SignedInShell viewer={viewer}>{children}</SignedInShell>;
}
