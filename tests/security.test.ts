import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { createGroup, createInvite, joinGroup, loadGroup, removeMember } from "@/lib/groups";

// Checks added after the security review of 13 Dec 2026.
const run = `s${Date.now()}`;

async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}
afterAll(async () => {
  await db.$disconnect();
});

describe("security review fixes", () => {
  it("an odayga who switches two-step login off can still manage the group", async () => {
    // Two-step login is optional, not required, for running a group.
    const odayga = await person("Faadumo");
    const groupId = await createGroup(odayga, { name: "Well fund", purpose: "", goal: "" });
    await db.user.update({ where: { id: odayga.id }, data: { twoFactorEnabled: false } });
    const token = await createInvite(odayga, groupId);
    expect(token).toBeTruthy();
    expect(await loadGroup(odayga, groupId)).not.toBeNull();
  });

  it("the access log staff read does not say who was removed from a group", async () => {
    const odayga = await person("Cali");
    const member = await person("Xaliimo");
    const groupId = await createGroup(odayga, { name: "Eid fund", purpose: "", goal: "" });
    await joinGroup(member, await createInvite(odayga, groupId), true);
    const membershipId = (await loadGroup(member, groupId))!.me.membershipId;
    await removeMember(odayga, groupId, membershipId, "Moved away");
    const row = await db.auditLog.findFirstOrThrow({ where: { action: "group.member_removed", actorId: odayga.id } });
    expect(row.targetType).toBe("group");
    expect(JSON.stringify(row)).not.toContain(member.id);
  });
});
