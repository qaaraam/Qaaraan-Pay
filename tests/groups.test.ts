import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import {
  GroupError,
  cancelInvite,
  createGroup,
  createInvite,
  forgetExpiredInvites,
  handOver,
  joinGroup,
  leaveGroup,
  loadGroup,
  myGroups,
  parsePounds,
  openInvites,
  readInvite,
  removeMember,
} from "@/lib/groups";
import { canChangeRole } from "@/lib/staff";

const run = `g${Date.now()}`;

async function person(name: string, twoStep = true): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name.toLowerCase()}-${run}@example.test`, emailVerified: true, twoFactorEnabled: twoStep },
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

describe("invites", () => {
  const waiting = async () => openInvites((await loadGroup(odayga, groupId))!);

  it("only the odayga can invite, and needs a real name and email", async () => {
    await expect(createInvite(amina, groupId, musa)).rejects.toThrow("Only the odayga");
    await expect(createInvite(odayga, groupId, { name: "Amina", email: "not an email" })).rejects.toThrow("email address");
    await expect(createInvite(odayga, groupId, { name: " ", email: amina.email })).rejects.toThrow("The name needs");
    token = await createInvite(odayga, groupId, { name: "Amina", email: `  ${amina.email.toUpperCase()} ` });
    expect(await waiting()).toMatchObject([{ token, name: "Amina", email: amina.email }]);
  });

  it("stores the link, name and email encrypted", async () => {
    const invite = await db.invite.findFirstOrThrow({ where: { groupId, revokedAt: null } });
    expect(invite.tokenHash).not.toBe(token);
    const raw = JSON.stringify(invite);
    for (const secret of [token, "Amina", amina.email]) expect(raw).not.toContain(secret);
  });

  it("shows nothing about the group until the right person is signed in", async () => {
    for (const [viewer, state] of [[null, "signIn"], [outsider, "otherEmail"]] as const) {
      const seen = await readInvite(viewer, token);
      expect(seen).toEqual({ state, hint: "a•••@example.test" });
    }
    expect(await readInvite(amina, token)).toMatchObject({ state: "ready", groupName: "Roof fund", odaygaName: "Hodan" });
    expect(await readInvite(amina, "x".repeat(32))).toEqual({ state: "bad" });
  });

  it("does not work for anyone with another email", async () => {
    await expect(joinGroup(outsider, token, true)).rejects.toThrow("different email");
    expect(await loadGroup(outsider, groupId)).toBeNull();
  });

  it("needs agreement to join, then works once", async () => {
    await expect(joinGroup(amina, token, false)).rejects.toThrow("agree");
    expect(await joinGroup(amina, token, true)).toBe(groupId);
    expect((await myGroups(amina))[0]?.name).toBe("Roof fund");
    // Used: nobody else can use it, and the person themselves is taken to the group.
    expect((await readInvite(musa, token)).state).toBe("bad");
    expect((await readInvite(null, token)).state).toBe("bad");
    expect(await readInvite(amina, token)).toEqual({ state: "member", groupId });
    // The name and email are forgotten.
    expect(await db.invite.findFirstOrThrow({ where: { groupId, usedById: amina.id } })).toMatchObject({ emailEnc: null, nameEnc: null });
    await expect(createInvite(odayga, groupId, amina)).rejects.toThrow("already in your group");
  });

  it("pressed twice at the same moment, joins once", async () => {
    const link = await createInvite(odayga, groupId, musa);
    const both = await Promise.allSettled([joinGroup(musa, link, true), joinGroup(musa, link, true)]);
    expect(both.some((r) => r.status === "fulfilled")).toBe(true);
    expect(await db.membership.count({ where: { groupId, userId: musa.id } })).toBe(1);
  });

  it("two people can be invited at once; a second invite for one email stops only the first for it", async () => {
    const other = await createInvite(odayga, groupId, { name: "Other", email: "other@example.test" });
    const first = await createInvite(odayga, groupId, outsider);
    const second = await createInvite(odayga, groupId, outsider);
    expect((await readInvite(outsider, first)).state).toBe("bad");
    expect((await readInvite(outsider, second)).state).toBe("ready");
    expect((await waiting()).map((i) => i.token)).toEqual([second, other]);
  });

  it("can be switched off, only by this group's odayga", async () => {
    const [mine] = await waiting();
    const theirGroup = (await myGroups(musa)).find((g) => g.role === "ODAYGA")!.id;
    await expect(cancelInvite(amina, groupId, mine!.id)).rejects.toThrow("Only the odayga");
    await expect(cancelInvite(musa, theirGroup, mine!.id)).rejects.toThrow("no longer waiting");
    await cancelInvite(odayga, groupId, mine!.id);
    expect((await readInvite(outsider, mine!.token)).state).toBe("bad");
    await expect(joinGroup(outsider, mine!.token, true)).rejects.toThrow("expired");
  });

  it("an expired invite does not work, and its email is forgotten", async () => {
    const t = await createInvite(odayga, groupId, outsider);
    const row = await db.invite.findFirstOrThrow({ where: { groupId }, orderBy: { createdAt: "desc" } });
    await db.invite.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await readInvite(outsider, t)).state).toBe("bad");
    await forgetExpiredInvites();
    expect((await db.invite.findUniqueOrThrow({ where: { id: row.id } })).emailEnc).toBeNull();
  });

  it("an old link made for a whole group no longer works", async () => {
    const t = await createInvite(odayga, groupId, outsider);
    await db.invite.updateMany({ where: { groupId, revokedAt: null, usedAt: null }, data: { emailEnc: null, nameEnc: null } });
    expect((await readInvite(outsider, t)).state).toBe("bad");
    await expect(joinGroup(outsider, t, true)).rejects.toThrow("expired");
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
    await leaveGroup(musa, groupId);
    const spare = await createInvite(odayga, groupId, musa);
    await db.membership.update({ where: { id: m.membershipId }, data: { status: "ACTIVE" } });
    await expect(removeMember(odayga, groupId, m.membershipId, "")).rejects.toThrow("reason");
    await removeMember(odayga, groupId, m.membershipId, "Asked to leave");
    expect(await loadGroup(musa, groupId)).toBeNull();
    await expect(joinGroup(musa, spare, true)).rejects.toThrow("removed");
    await expect(createInvite(odayga, groupId, musa)).rejects.toThrow("cannot be invited again");
  });

  it("a member can leave, and rejoin only with a new invite", async () => {
    await leaveGroup(amina, groupId);
    expect(await loadGroup(amina, groupId)).toBeNull();
    await expect(joinGroup(amina, token, true)).rejects.toThrow("expired");
    await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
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
