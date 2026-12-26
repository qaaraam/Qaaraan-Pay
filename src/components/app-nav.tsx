import { Suspense } from "react";
import { Shell } from "@/components/shell";
import type { Viewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { myGroups } from "@/lib/groups";
import { isStaff } from "@/lib/roles";

/** Members and group heads. Staff screens have their own menu: src/app/staff/staff-shell.tsx. */
export async function SignedInShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const groups = await Promise.all(
    (await myGroups(viewer)).filter((g) => !g.stopped).map(async (g) => ({
      id: g.id,
      name: g.name,
      odayga: g.role === "ODAYGA",
      proofs: g.role === "ODAYGA" ? await db.proof.count({ where: { groupId: g.id, status: "PENDING" } }) : 0,
    })),
  );
  return (
    <Suspense>
      <Shell name={viewer.name} image={viewer.image ?? null} staff={isStaff(viewer)} groups={groups}>
        {children}
      </Shell>
    </Suspense>
  );
}
