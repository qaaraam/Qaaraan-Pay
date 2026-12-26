import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { memberReference } from "@/lib/money";
import { allowed } from "@/lib/roles";
import { accountTotals, deleteAccount, listAccounts, saveCustomRole, setRole } from "@/lib/staff";
import { listGroups, staffGroup } from "@/lib/staff-groups";

const run = `d${Date.now()}`;
async function person(name: string, role: Viewer["role"] = "USER"): Promise<Viewer> {
  const id = `${name.toLowerCase()}-${run}`;
  const user = await db.user.create({ data: { id, name, email: `${id}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role } });
  return { id, email: user.email, name, role, twoFactorEnabled: true };
}
const sure = { typed: "delete", reason: "Fake account" };

let boss: Viewer, admin: Viewer, head: Viewer, amina: Viewer, helper: Viewer;
let groupId: string, aminaId: string, roleId: string;

beforeAll(async () => {
  [boss, admin, head, amina, helper] = [await person("Boss", "SUPER_ADMIN"), await person("Admin", "ADMIN"), await person("Hodan"), await person("Amina"), await person("Helper")];
  groupId = await createGroup(head, { name: "Well Fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(head, groupId, amina), true);
  aminaId = (await loadGroup(head, groupId))!.members.find((m) => m.name === "Amina")!.membershipId;
  roleId = await saveCustomRole(boss, null, { name: `Helper ${run}`, permissions: ["accounts.list"] });
  await setRole(boss, helper.id, "CUSTOM", roleId);
});
afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  vi.restoreAllMocks();
});
afterAll(async () => {
  await db.$disconnect();
});

describe("account filters", () => {
  const emails = async (show: string) => (await listAccounts(boss, run, 1, show)).rows.map((r) => r.email).sort();

  it("shows one role, group heads, members or locked accounts", async () => {
    expect(await emails("all")).toHaveLength(5);
    expect(await emails("super")).toEqual([boss.email]);
    expect(await emails("admin")).toEqual([admin.email]);
    expect(await emails("support")).toEqual([]);
    expect(await emails(`custom:${roleId}`)).toEqual([helper.email]);
    expect(await emails("heads")).toEqual([head.email]);
    expect(await emails("members")).toEqual([amina.email]);
    expect(await emails("locked")).toEqual([]);
  });

  it("falls back to everyone for a filter it does not know", async () => {
    expect((await listAccounts(boss, run, 1, "nonsense")).filter).toBe("all");
  });

  it("finds a group from a member's payment reference", async () => {
    expect((await listGroups(boss, memberReference(aminaId), "all", 1)).rows.map((g) => g.id)).toEqual([groupId]);
  });
});

describe("staff delete an account", () => {
  it("only with the permission, never staff or yourself", async () => {
    expect(allowed(admin, "accounts.delete")).toBe(false);
    await expect(deleteAccount(admin, amina.id, sure)).rejects.toThrow("cannot delete");
    await expect(deleteAccount(boss, boss.id, sure)).rejects.toThrow("cannot delete");
    await expect(deleteAccount(boss, admin.id, sure)).rejects.toThrow("cannot delete");
    expect((await staffGroup(admin, groupId))!.members.every((m) => m.userId === null)).toBe(true);
  });

  it("needs the word DELETE and a reason, and refuses a head with other people in the group", async () => {
    await expect(deleteAccount(boss, amina.id, { ...sure, typed: "yes" })).rejects.toThrow("Type DELETE");
    await expect(deleteAccount(boss, amina.id, { ...sure, reason: "no" })).rejects.toThrow("reason");
    await expect(deleteAccount(boss, head.id, sure)).rejects.toThrow("make another member the group head");
  });

  it("deletes nothing when Stripe does not answer", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only";
    await db.membership.update({ where: { id: aminaId }, data: { subscriptionId: `sub_${run}`, subscriptionStatus: "active" } });
    vi.spyOn(stripe().subscriptions, "cancel").mockRejectedValue(new Stripe.errors.StripeConnectionError({ message: "down" } as never));
    await expect(deleteAccount(boss, amina.id, sure)).rejects.toThrow("not deleted");
    expect((await db.user.findUniqueOrThrow({ where: { id: amina.id } })).email).toBe(amina.email);
  });

  it("stops the £1, removes the person, keeps the group and logs who did it", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only";
    const cancel = vi.spyOn(stripe().subscriptions, "cancel").mockResolvedValue({} as never);
    await db.pushSubscription.create({ data: { userId: amina.id, endpoint: `https://push.example/${run}`, p256dh: "x", auth: "x" } });
    await db.feedback.create({ data: { userId: amina.id, kind: "PROBLEM", text: "hello there" } });
    const before = await accountTotals(boss);
    await deleteAccount(boss, amina.id, sure);
    expect(cancel).toHaveBeenCalledWith(`sub_${run}`);
    const user = await db.user.findUniqueOrThrow({ where: { id: amina.id } });
    expect(user).toMatchObject({ name: "Closed account", email: `closed-${amina.id}@closed.invalid`, lockedReason: "Deleted by Qaaraan Pay" });
    expect(await db.feedback.count({ where: { userId: amina.id } })).toBe(0);
    expect(await db.pushSubscription.count({ where: { userId: amina.id } })).toBe(0);
    expect((await staffGroup(boss, groupId))!.members).toHaveLength(1);
    expect((await listAccounts(boss, amina.id, 1)).rows).toEqual([]);
    expect((await accountTotals(boss)).all).toBe(before.all - 1);
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "staff.account_deleted", targetId: amina.id } });
    expect(log).toMatchObject({ actorId: boss.id, detail: { reason: "Fake account" } });
    await expect(deleteAccount(boss, amina.id, sure)).rejects.toThrow("cannot delete");
  });

  it("deletes a head who is alone, with their group", async () => {
    await deleteAccount(boss, head.id, sure);
    expect(await db.group.findUnique({ where: { id: groupId } })).toBeNull();
  });
});
