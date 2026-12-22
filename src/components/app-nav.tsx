import { Suspense } from "react";
import { Shell } from "@/components/shell";
import type { Viewer } from "@/lib/dal";
import { myGroups } from "@/lib/groups";
import { isStaff } from "@/lib/roles";

export async function SignedInShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const groups = (await myGroups(viewer)).map((g) => ({ id: g.id, name: g.name, odayga: g.role === "ODAYGA" }));
  return (
    <Suspense>
      <Shell name={viewer.name} image={viewer.image ?? null} staff={isStaff(viewer.role)} groups={groups}>
        {children}
      </Shell>
    </Suspense>
  );
}
