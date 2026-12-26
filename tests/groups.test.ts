import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import {
  GroupError,
  activeInvite,
  createGroup,
  createInvite,
  handOver,
  joinGroup,
  leaveGroup,
  loadGroup,
  myGroups,
  parsePounds,
  previewInvite,
  removeMember,
  revokeInvites,
} from "@/lib/groups";
import { canChangeRole } from "@/lib/staff";

const run = `g${Date.now()}`;

async function person(name: string, twoStep = true): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: twoStep },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: twoStep };
}

let odayga: Viewer, amina: Viewer, musa: Viewer, outsider: Viewer;
let groupId: string;
let token: string;

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  musa = await person("Musa", false);
  outsider = await person("Outsider");
});

afterAll(async () => {
  await db.$disconnect();
});

describe("money", () => {
  it("reads pounds as pence", () => {
    expect(parsePounds("2,000.50")).toBe(200050);
    expect(parsePounds("£12")).toBe(1200);
    expect(parsePounds("")).toBeNull();
    expect(() => parsePounds("12.345")).toThrow(GroupError);
    expect(() => parsePounds("0.50")).toThrow(GroupError);
  });
});

describe("opening a group", () => {
  it("needs two-step login (the odayga must have it, 26 Dec 2026)", async () => {
    await expect(createGroup(musa, { name: "Musa fund", purpose: "", goal: "" })).rejects.toThrow(
      "Switch on two-step login before you open a group.",
    );
    await db.user.update({ where: { id: musa.id }, data: { twoFactorEnabled: true } });
    const id = await createGroup(musa, { name: "Musa fund", purpose: "", goal: "" });
    expect(await loadGroup(musa, id)).not.toBeNull();
  });

  it("opens a group and makes the creator its odayga", async () => {
    groupId = await createGroup(odayga, { name: "Roof fund", purpose: "New roof for the hall", goal: "2000" });
    const loaded = await loadGroup(odayga, groupId);
    expect(loaded?.group.name).toBe("Roof fund");
    expect(loaded?.group.goalPence).toBe(200000);
    expect(loaded?.me.role).toBe("ODAYGA");
  });

  it("stores the name, purpose and goal encrypted", async () => {
    const raw = await db.group.findUniqueOrThrow({ where: { id: groupId } });
    expect(raw.nameEnc).not.toContain("Roof");
    expect(raw.purposeEnc).not.toContain("roof");
    expect(raw.goalEnc).not.toContain("200000");
    const member = await db.membership.findFirstOrThrow({ where: { groupId } });
    expect(member.displayNameEnc).not.toContain("Hodan");
  });

  it("allows one group per odayga", async () => {
    await expect(createGroup(odayga, { name: "Second fund", purpose: "", goal: "" })).rejects.toThrow("one group");
  });
});

describe("invite links", () => {
  it("only the odayga can make a link", async () => {
    await expect(createInvite(amina, groupId)).rejects.toThrow(GroupError);
    token = await createInvite(odayga, groupId);
    const preview = await previewInvite(token);
    expect(preview?.groupName).toBe("Roof fund");
    expect(preview?.odaygaName).toBe("Hodan");
  });

  it("keeps only a hash of the link for lookup", async () => {
    const invite = await db.invite.findFirstOrThrow({ where: { groupId, revokedAt: null } });
    expect(invite.tokenHash).not.toBe(token);
    expect(invite.tokenEnc).not.toContain(token);
  });

  it("needs agreement to join, then joins", async () => {
    await expect(joinGroup(amina, token, false)).rejects.toThrow("agree");
    expect(await joinGroup(amina, token, true)).toBe(groupId);
    await joinGroup(musa, token, true);
    const loaded = await loadGroup(amina, groupId);
    expect(loaded?.members.map((m) => m.name).sort()).toEqual(["Amina", "Hodan", "Musa"]);
    expect((await myGroups(amina))[0]?.name).toBe("Roof fund");
  });

  it("a new link stops the old one", async () => {
    const fresh = await createInvite(odayga, groupId);
    expect(await previewInvite(token)).toBeNull();
    const loaded = await loadGroup(odayga, groupId);
    expect((await activeInvite(groupId, loaded!.cipher))?.token).toBe(fresh);
    await revokeInvites(odayga, groupId);
    expect(await previewInvite(fresh)).toBeNull();
    await expect(joinGroup(outsider, fresh, true)).rejects.toThrow("expired");
  });

  it("an expired link does not work", async () => {
    const t = await createInvite(odayga, groupId);
    await db.invite.updateMany({ where: { groupId, revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await previewInvite(t)).toBeNull();
  });
});

describe("privacy", () => {
  it("someone outside the group cannot open it", async () => {
    expect(await loadGroup(outsider, groupId)).toBeNull();
    expect(await loadGroup(outsider, "not-a-real-id")).toBeNull();
  });

  it("staff tools never read group tables (staff code has no group access)", async () => {
    const staffCode = await import("node:fs").then((fs) => fs.readFileSync("src/lib/staff.ts", "utf8"));
    expect(staffCode).not.toMatch(/db\.(group|membership|invite)\b/);
    expect(canChangeRole).toBeTypeOf("function");
  });

  it("views are logged at most once per half hour", async () => {
    await loadGroup(amina, groupId);
    await loadGroup(amina, groupId);
    const views = await db.auditLog.count({ where: { actorId: amina.id, targetId: groupId, action: "group.viewed" } });
    expect(views).toBe(1);
  });
});

describe("leaving, removing and handing over", () => {
  it("the odayga cannot leave without handing over", async () => {
    await expect(leaveGroup(odayga, groupId)).rejects.toThrow("Hand the group over");
  });

  it("hand-over fails if the new odayga already runs another group", async () => {
    // Musa already opened "Musa fund" in the earlier test, so he already runs a group.
    const loaded = await loadGroup(odayga, groupId);
    const m = loaded!.members.find((x) => x.name === "Musa")!;
    await expect(handOver(odayga, groupId, m.membershipId)).rejects.toThrow("already runs another group");
  });

  it("removing needs a reason, and a removed member cannot rejoin by link", async () => {
    const loaded = await loadGroup(odayga, groupId);
    const m = loaded!.members.find((x) => x.name === "Musa")!;
    await expect(removeMember(odayga, groupId, m.membershipId, "")).rejects.toThrow("reason");
    await removeMember(odayga, groupId, m.membershipId, "Asked to leave");
    expect(await loadGroup(musa, groupId)).toBeNull();
    const t = await createInvite(odayga, groupId);
    await expect(joinGroup(musa, t, true)).rejects.toThrow("removed");
  });

  it("a member can leave and rejoin with a link", async () => {
    await leaveGroup(amina, groupId);
    expect(await loadGroup(amina, groupId)).toBeNull();
    const t = await createInvite(odayga, groupId);
    await joinGroup(amina, t, true);
    expect((await loadGroup(amina, groupId))?.me.role).toBe("MEMBER");
  });

  it("hands the group over to a member with two-step login", async () => {
    const loaded = await loadGroup(odayga, groupId);
    const m = loaded!.members.find((x) => x.name === "Amina")!;
    await handOver(odayga, groupId, m.membershipId);
    expect((await loadGroup(amina, groupId))?.me.role).toBe("ODAYGA");
    expect((await loadGroup(odayga, groupId))?.me.role).toBe("MEMBER");
    expect((await db.group.findUniqueOrThrow({ where: { id: groupId } })).odaygaId).toBe(amina.id);
  });
});
