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
  it("an odayga who switches two-step login off can see the group but not manage it", async () => {
    // Required for the odayga only (Dahir, 26 Dec 2026). Members never need it.
    const odayga = await person("Faadumo");
    const groupId = await createGroup(odayga, { name: "Well fund", purpose: "", goal: "" });
    await db.user.update({ where: { id: odayga.id }, data: { twoFactorEnabled: false } });
    await expect(createInvite(odayga, groupId, { name: "Someone", email: "someone@example.test" })).rejects.toThrow("Switch on two-step login under Security to manage your group.");
    expect(await loadGroup(odayga, groupId)).not.toBeNull();
    await db.user.update({ where: { id: odayga.id }, data: { twoFactorEnabled: true } });
    expect(await createInvite(odayga, groupId, { name: "Someone", email: "someone@example.test" })).toBeTruthy();
  });

  it("a member without two-step login can join and use the group", async () => {
    const odayga = await person("Hodan");
    const member = await db.user.create({
      data: { id: `Bile-${run}`, name: "Bile", email: `bile-${run}@example.test`, emailVerified: true, twoFactorEnabled: false },
    });
    const viewer: Viewer = { id: member.id, email: member.email, name: member.name, role: "USER", twoFactorEnabled: false };
    const groupId = await createGroup(odayga, { name: "Hall fund", purpose: "", goal: "" });
    await joinGroup(viewer, await createInvite(odayga, groupId, viewer), true);
    expect((await loadGroup(viewer, groupId))?.me.role).toBe("MEMBER");
  });

  it("the access log staff read does not say who was removed from a group", async () => {
    const odayga = await person("Cali");
    const member = await person("Xaliimo");
    const groupId = await createGroup(odayga, { name: "Eid fund", purpose: "", goal: "" });
    await joinGroup(member, await createInvite(odayga, groupId, member), true);
    const membershipId = (await loadGroup(member, groupId))!.me.membershipId;
    await removeMember(odayga, groupId, membershipId, "Moved away");
    const row = await db.auditLog.findFirstOrThrow({ where: { action: "group.member_removed", actorId: odayga.id } });
    expect(row.targetType).toBe("group");
    expect(JSON.stringify(row)).not.toContain(member.id);
  });
});
