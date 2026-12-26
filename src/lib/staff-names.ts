import "server-only";
import { groupCipher, unwrapGroupKey } from "@/lib/crypto";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { allowed } from "@/lib/roles";

/**
 * Group names and members' names, for staff with the permission `groups.names` only (Dahir, 26 Dec 2026).
 * This is the one staff file that opens anything a group keeps encrypted, and it opens these two
 * fields and nothing else: never savings, proofs, statements or chat. A test checks that. The
 * privacy page and a note in every group tell people about it.
 */
export type GroupNames = { group: string; members: Map<string, string> };

/** By group id. Empty for staff who may not see names. */
export async function groupNames(viewer: Viewer, groupIds?: string[]): Promise<Map<string, GroupNames>> {
  const out = new Map<string, GroupNames>();
  if (!allowed(viewer, "groups.view") || !allowed(viewer, "groups.names")) return out;
  // ponytail: opens every group's names to search them, as encrypted names cannot be searched in SQL. Fine up to a few thousand groups.
  const rows = await db.group.findMany({
    where: groupIds ? { id: { in: groupIds } } : {},
    select: { id: true, wrappedKey: true, nameEnc: true, memberships: { where: { OR: [{ status: "ACTIVE" }, { staffRemovedAt: { not: null } }] }, select: { id: true, displayNameEnc: true } } },
  });
  for (const g of rows) {
    try {
      const c = groupCipher(g.id, unwrapGroupKey(g.id, g.wrappedKey));
      out.set(g.id, { group: c.dec("name", g.nameEnc), members: new Map(g.memberships.map((m) => [m.id, c.dec("display-name", m.displayNameEnc)])) });
    } catch (error) {
      // One group that cannot be opened must not close the whole list: it is shown by its code.
      console.error(`[staff] names of one group could not be read: ${(error as Error).message}`);
    }
  }
  return out;
}
