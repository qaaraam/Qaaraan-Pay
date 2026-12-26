import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { postMessage, readChat } from "@/lib/chat";
import { closeAccount, closeBlocker, exportMyData } from "@/lib/data-rights";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { decideProof, groupMoney, openProofFile, submitProof } from "@/lib/money";

const run = `d${Date.now()}`;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const PASSWORD = "lantern meadow copper 7719";

async function person(name: string, role: Viewer["role"] = "USER"): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role },
  });
  await db.account.create({
    data: { id: `acc-${name}-${run}`, accountId: user.id, providerId: "credential", userId: user.id, password: await hashPassword(PASSWORD) },
  });
  await db.session.create({ data: { id: `ses-${name}-${run}`, token: `tok-${name}-${run}`, userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) } });
  return { id: user.id, email: user.email, name: user.name, role, twoFactorEnabled: true };
}
afterAll(async () => {
  await db.$disconnect();
});

let odayga: Viewer, amina: Viewer, bashir: Viewer;
let groupId: string;

beforeAll(async () => {
  odayga = await person("Hawo");
  amina = await person("Amina");
  bashir = await person("Bashir");
  groupId = await createGroup(odayga, { name: "School Fees Circle", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
  await joinGroup(bashir, await createInvite(odayga, groupId, bashir), true);

  const accepted = await submitProof(amina, groupId, { amount: "40", paidOn: "2026-12-01", note: "December share", file: { bytes: PNG, name: "dec.png" } });
  await decideProof(odayga, groupId, accepted, "accept", "");
  await submitProof(amina, groupId, { amount: "15", paidOn: "2026-12-05", note: "waiting one", file: { bytes: PNG, name: "w.png" } });
  await postMessage(amina, groupId, "Amina's private chat line");
  await postMessage(bashir, groupId, "Bashir says hello");
});

describe("download my data", () => {
  it("holds the person's own data and nobody else's", async () => {
    const data = await exportMyData(amina);
    const text = JSON.stringify(data);
    expect(data.account.email).toBe(amina.email);
    expect(data.groups[0]!.group).toBe("School Fees Circle");
    expect(text).toContain("December share");
    expect(text).toContain("Amina's private chat line");
    expect(data.groups[0]!.paymentsInTheStatement).toHaveLength(1);
    expect(text).not.toMatch(/Bashir|Hawo/);
    expect(text).not.toMatch(/tok-|password|scrypt/i);
  });
});

describe("close my account", () => {
  it("is refused for staff and for an odayga with members", async () => {
    const staff = await person("Staffer", "SUPPORT");
    expect(await closeBlocker(staff)).toMatch(/super admin/);
    expect(await closeBlocker(odayga)).toMatch(/Hand it over/);
    await expect(closeAccount(odayga, { password: PASSWORD, typed: "CLOSE" })).rejects.toThrow(/Hand it over/);
  });

  it("needs the right password and the word CLOSE", async () => {
    await expect(closeAccount(amina, { password: "wrong password here", typed: "CLOSE" })).rejects.toThrow(/password/);
    await expect(closeAccount(amina, { password: PASSWORD, typed: "yes" })).rejects.toThrow(/CLOSE/);
    expect((await db.user.findUniqueOrThrow({ where: { id: amina.id } })).email).toBe(amina.email);
  });

  it("removes personal details but keeps the group's totals", async () => {
    const before = await groupMoney((await loadGroup(odayga, groupId))!);
    await closeAccount(amina, { password: PASSWORD, typed: "close" });

    const user = await db.user.findUniqueOrThrow({ where: { id: amina.id } });
    expect(user.email).toBe(`closed-${amina.id}@closed.invalid`);
    expect(user.name).toBe("Closed account");
    expect(user.lockedAt).not.toBeNull();
    expect(await db.session.count({ where: { userId: amina.id } })).toBe(0);
    expect(await db.account.count({ where: { userId: amina.id } })).toBe(0);
    expect(await loadGroup(amina, groupId)).toBeNull();

    const loaded = (await loadGroup(odayga, groupId))!;
    const after = await groupMoney(loaded);
    expect(after.balance).toBe(before.balance);
    expect(after.totalIn).toBe(before.totalIn);
    expect(JSON.stringify(after)).toContain("Former member");
    expect(JSON.stringify(after)).not.toContain("Amina");

    const chat = await readChat(loaded);
    expect(JSON.stringify(chat)).not.toContain("private chat line");
    expect(chat.find((m) => m.deleted)?.deleted).toBe("Deleted by the sender");
    expect(JSON.stringify(chat)).toContain("Bashir says hello");

    const proofs = await db.proof.findMany({ where: { groupId } });
    expect(proofs).toHaveLength(1);
    expect(await openProofFile(odayga, groupId, proofs[0]!.id)).toBeNull();
  });

  it("closes a group the person ran alone", async () => {
    const solo = await person("Solo");
    const soloGroup = await createGroup(solo, { name: "Just me", purpose: "", goal: "" });
    expect(await closeBlocker(solo)).toBeNull();
    await closeAccount(solo, { password: PASSWORD, typed: "CLOSE" });
    expect(await db.group.findUnique({ where: { id: soloGroup } })).toBeNull();
  });
});
