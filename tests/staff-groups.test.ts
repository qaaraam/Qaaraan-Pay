import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { applyCheckoutSession, handleStripeEvent, startFeeCheckout, startMemberCheckout, stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { closeBlocker } from "@/lib/data-rights";
import { createGroup, createInvite, groupCode, handOver, joinGroup, loadGroup, myGroups, readInvite, stoppedIn } from "@/lib/groups";
import { postMessage } from "@/lib/chat";
import { memberReference } from "@/lib/money";
import { deleteCustomRole, giveRoleByEmail, saveCustomRole, setRole, staffTeam } from "@/lib/staff";
import { feeMonths, feeTotals, listFees } from "@/lib/staff-money";
import { groupTotals, listGroups, moveGroup, moveMember, staffGroup } from "@/lib/staff-groups";

const run = `s${Date.now()}`;
const day = 86_400_000;

async function person(name: string, role: Viewer["role"] = "USER"): Promise<Viewer> {
  const id = `${name.toLowerCase()}-${run}`;
  const user = await db.user.create({ data: { id, name, email: `${id}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role } });
  return { id, email: user.email, name, role, twoFactorEnabled: true };
}

let boss: Viewer, admin: Viewer, support: Viewer, head: Viewer, amina: Viewer, musa: Viewer, guest: Viewer;
let groupId: string, aminaId: string, musaId: string, token: string;
const stripeOn = () => (process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only");

beforeAll(async () => {
  [boss, admin, support] = [await person("Boss", "SUPER_ADMIN"), await person("Admin", "ADMIN"), await person("Support", "SUPPORT")];
  [head, amina, musa, guest] = [await person("Hodan"), await person("Amina"), await person("Musa"), await person("Guest")];
  groupId = await createGroup(head, { name: "Secret Well Fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(head, groupId, amina), true);
  await joinGroup(musa, await createInvite(head, groupId, musa), true);
  token = await createInvite(head, groupId, guest);
  const members = (await loadGroup(head, groupId))!.members;
  aminaId = members.find((m) => m.name === "Amina")!.membershipId;
  musaId = members.find((m) => m.name === "Musa")!.membershipId;
});
afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  vi.restoreAllMocks();
});
afterAll(async () => {
  await db.$disconnect();
});

describe("what staff see of a group", () => {
  it("shows payment facts, never the group's own data", async () => {
    const list = await listGroups(support, head.email, "all", 1);
    expect(list.rows).toHaveLength(1);
    const text = JSON.stringify([list, await staffGroup(support, groupId)]);
    expect(text).toContain(groupCode(groupId));
    expect(text).toContain(memberReference(aminaId));
    expect(text).not.toMatch(/Secret Well|Amina|Musa/);
    expect(text).not.toContain(amina.email);
  });

  it("reads no encrypted group fields", () => {
    const code = readFileSync("src/lib/staff-groups.ts", "utf8");
    expect(code).not.toMatch(/Enc\b|wrappedKey|cipher|db\.(message|proof|entry|statement|invite)\b/);
  });

  it("shows names only with the permission to see them, and still nothing else", async () => {
    const seen = JSON.stringify(await staffGroup(boss, groupId));
    expect(seen).toMatch(/Secret Well Fund.*Amina.*Musa|Musa.*Amina/);
    expect((await listGroups(boss, "secret well", "all", 1)).rows.map((g) => g.id)).toContain(groupId);
    const byPerson = (await listGroups(boss, "amina", "all", 1)).rows.find((g) => g.id === groupId);
    expect(byPerson).toMatchObject({ name: "Secret Well Fund", found: "Amina" });
    expect((await listGroups(admin, "secret well", "all", 1)).rows).toHaveLength(0);
    expect(JSON.stringify(await staffGroup(admin, groupId))).not.toMatch(/Secret Well|Amina|Musa/);
    const code = readFileSync("src/lib/staff-names.ts", "utf8");
    expect([...new Set(code.match(/\w+Enc\b/g))].sort()).toEqual(["displayNameEnc", "nameEnc"]);
    expect(code).not.toMatch(/db\.(message|proof|entry|statement|invite)\b/);
  });

  it("is not for ordinary users, even the group's own head", async () => {
    await expect(listGroups(head, "", "all", 1)).rejects.toThrow("Not allowed");
    await expect(staffGroup(head, groupId)).rejects.toThrow("Not allowed");
    await expect(groupTotals(head)).rejects.toThrow("Not allowed");
    await expect(moveGroup(head, groupId, "suspend", "because I can")).rejects.toThrow("not found");
  });

  it("says who has paid and who has not", async () => {
    expect((await listGroups(support, head.email, "all", 1)).rows[0]!.payment.text).toBe("Payments are off");
    stripeOn();
    expect((await listGroups(support, head.email, "unpaid", 1)).rows[0]!.payment.text).toBe("£10 not paid");
    const before = await groupTotals(support);

    // The £10 is paid; the free month is over; Amina pays, Musa does not.
    const old = new Date(Date.now() - 20 * day);
    await db.group.update({ where: { id: groupId }, data: { feePaidAt: old, freeUntil: old } });
    await db.membership.updateMany({ where: { groupId }, data: { joinedAt: old } });
    await db.membership.update({ where: { id: aminaId }, data: { subscriptionId: `sub-a-${run}`, subscriptionStatus: "active", paidUntil: new Date(Date.now() + 9 * day) } });
    const row = (await listGroups(support, head.email, "unpaid", 1)).rows[0]!;
    expect(row).toMatchObject({ payment: { text: "1 of 2 members has not paid" }, paying: 1, owing: 1 });
    const after = await groupTotals(support);
    expect(before.latePence - after.latePence).toBe(1000 - 100);
    expect(after.monthlyPence - before.monthlyPence).toBe(100);

    await db.membership.update({ where: { id: musaId }, data: { subscriptionId: `sub-m-${run}`, subscriptionStatus: "active", paidUntil: new Date(Date.now() + 9 * day) } });
    expect((await listGroups(support, head.email, "paid", 1)).rows[0]!.payment.text).toBe("All paid");
  });
});

describe("the money Qaaraan Pay was paid", () => {
  it("writes each £10 and £1 down once, from Stripe", async () => {
    stripeOn();
    const before = await feeTotals(admin);
    const other = await person("Kaltun");
    const newGroup = await createGroup(other, { name: "Second fund", purpose: "", goal: "" });
    const checkout = { id: `cs_${run}`, mode: "payment", payment_status: "paid", status: "complete", customer: "c", subscription: null, metadata: { kind: "fee", groupId: newGroup, userId: other.id } } as const;
    await applyCheckoutSession(checkout);
    await applyCheckoutSession(checkout);

    const until = Math.floor((Date.now() + 9 * day) / 1000);
    const sub = { id: `sub-a-${run}`, status: "active", metadata: { groupId, membershipId: aminaId }, trial_end: null, items: { data: [{ current_period_end: until }] } };
    vi.spyOn(stripe().subscriptions, "retrieve").mockResolvedValue(sub as never);
    const invoice = (event: string, id: string, amount_paid: number) =>
      handleStripeEvent({ id: `${event}-${run}`, type: "invoice.paid", created: Math.floor(Date.now() / 1000), data: { object: { id: `${id}-${run}`, amount_paid, parent: { subscription_details: { subscription: sub.id } } } } } as never);
    await invoice("evt1", "in_1", 100);
    await invoice("evt2", "in_1", 100); // the same invoice, told twice
    await invoice("evt3", "in_free", 0); // a free trial is not a payment

    const after = await feeTotals(admin);
    expect(after.allPence - before.allPence).toBe(1100);
    expect(after.thisMonth - before.thisMonth).toBe(1100);
    const mine = (await listFees(admin, 1)).rows.filter((r) => r.id.endsWith(run));
    expect(mine.map((r) => [r.kind, r.pence]).sort()).toEqual([["GROUP", 1000], ["MONTHLY", 100]]);
    expect(mine.find((r) => r.kind === "MONTHLY")).toMatchObject({ group: groupCode(groupId), member: memberReference(aminaId) });
    expect(JSON.stringify(mine)).not.toMatch(/Second fund|Amina|Kaltun/);
  });

  it("is not for support, and puts payments in the right UK month", async () => {
    await expect(feeTotals(support)).rejects.toThrow("Not allowed");
    await expect(listFees(support, 1)).rejects.toThrow("Not allowed");
    const months = feeMonths([{ paidAt: new Date("2026-06-30T23:30:00Z"), kind: "GROUP", pence: 1000 }], new Date("2026-07-15T12:00:00Z"), 12);
    expect(months).toHaveLength(12);
    expect(months.at(-1)).toMatchObject({ key: "2026-07", groupPence: 1000 }); // 00:30 on 1 July in London
    expect(months[0]!.key).toBe("2025-08");
  });
});

describe("suspending and removing a group", () => {
  it("follows the role's permissions and needs a reason", async () => {
    await expect(moveGroup(support, groupId, "suspend", "not paid")).rejects.toThrow("Your role cannot");
    await expect(moveGroup(admin, groupId, "remove", "not paid")).rejects.toThrow("Your role cannot");
    await expect(moveGroup(admin, groupId, "suspend", " no ")).rejects.toThrow("reason");
  });

  it("closes the group to everyone, stops Stripe collecting, and comes back whole", async () => {
    stripeOn();
    const until = Math.floor((Date.now() + 25 * day) / 1000);
    const update = vi.spyOn(stripe().subscriptions, "update").mockResolvedValue({ status: "active", items: { data: [{ current_period_end: until }] } } as never);
    await moveGroup(admin, groupId, "suspend", "The £10 was not paid");
    expect(update).toHaveBeenCalledTimes(2);
    expect(update.mock.calls[0]![1]).toEqual({ pause_collection: { behavior: "void" } });

    expect(await loadGroup(head, groupId)).toBeNull();
    expect(await loadGroup(amina, groupId)).toBeNull();
    expect((await myGroups(amina))[0]!.stopped).toBe(true);
    await expect(postMessage(amina, groupId, "hello")).rejects.toThrow();
    expect((await readInvite(guest, token)).state).toBe("bad");
    await expect(startFeeCheckout(head, groupId, "http://x")).rejects.toThrow("stopped");
    await expect(startMemberCheckout(amina, groupId, "http://x")).rejects.toThrow("stopped");
    expect(await closeBlocker(head)).toContain("Contact support");
    // The reason is for the head only; members learn that it is suspended.
    expect(await stoppedIn(head, groupId)).toMatchObject({ stop: "groupSuspended", reason: "The £10 was not paid" });
    expect(await stoppedIn(amina, groupId)).toMatchObject({ stop: "groupSuspended", reason: null });
    expect(await stoppedIn(boss, groupId)).toBeNull();
    await expect(moveGroup(admin, groupId, "suspend", "again please")).rejects.toThrow("already changed");

    await moveGroup(admin, groupId, "restore", "");
    expect(update.mock.calls.at(-1)![1]).toEqual({ pause_collection: "" });
    expect((await loadGroup(amina, groupId))?.members).toHaveLength(3);
    // The bill cancelled during the suspension is not held against the member.
    expect((await db.membership.findUniqueOrThrow({ where: { id: aminaId } })).paidUntil?.getTime()).toBe(until * 1000);
  });

  it("changes nothing when Stripe fails", async () => {
    stripeOn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(stripe().subscriptions, "update").mockRejectedValue(new Error("down"));
    await expect(moveGroup(admin, groupId, "suspend", "a good reason")).rejects.toThrow("Stripe did not answer");
    expect(await loadGroup(head, groupId)).not.toBeNull();
  });

  it("removing cancels the £1 a month and keeps the records", async () => {
    stripeOn();
    const cancel = vi.spyOn(stripe().subscriptions, "cancel").mockResolvedValue({} as never);
    await moveGroup(boss, groupId, "remove", "Closed for breaking the terms");
    expect(cancel).toHaveBeenCalledTimes(2);
    delete process.env.STRIPE_SECRET_KEY;
    expect(await loadGroup(head, groupId)).toBeNull();
    expect((await listGroups(boss, head.email, "all", 1)).rows).toHaveLength(0);
    expect((await listGroups(boss, head.email, "removed", 1)).rows).toHaveLength(1);
    await expect(moveGroup(admin, groupId, "restore", "")).rejects.toThrow("Your role cannot");
    await moveGroup(boss, groupId, "restore", "");
    expect((await loadGroup(head, groupId))?.group.name).toBe("Secret Well Fund");
  });

  it("is in the access log, with the reason and no names", async () => {
    const rows = await db.auditLog.findMany({ where: { targetId: groupId, action: { startsWith: "staff.group_" } }, orderBy: { at: "asc" } });
    expect(rows.map((r) => r.action)).toEqual(["staff.group_suspended", "staff.group_restored", "staff.group_removed", "staff.group_restored"]);
    expect(rows[0]!.actorId).toBe(admin.id);
    expect(JSON.stringify(rows)).not.toMatch(/Secret Well|Amina|Musa/);
  });
});

describe("suspending and removing one member", () => {
  it("stops only that member", async () => {
    await moveMember(admin, groupId, musaId, "suspend", "Rude in the chat");
    expect(await loadGroup(musa, groupId)).toBeNull();
    expect(await stoppedIn(musa, groupId)).toMatchObject({ stop: "memberSuspended", reason: "Rude in the chat" });
    const seen = await loadGroup(head, groupId);
    expect(seen?.members.find((m) => m.membershipId === musaId)?.suspended).toBe(true);
    await expect(handOver(head, groupId, musaId)).rejects.toThrow("suspended");
    // Group suspended and back: the member stays suspended.
    await moveGroup(admin, groupId, "suspend", "Short check");
    await moveGroup(admin, groupId, "restore", "");
    expect(await loadGroup(musa, groupId)).toBeNull();
    await moveMember(admin, groupId, musaId, "restore", "");
    expect(await loadGroup(musa, groupId)).not.toBeNull();
  });

  it("keeps charging a suspended member until they are removed", async () => {
    stripeOn();
    const update = vi.spyOn(stripe().subscriptions, "update").mockResolvedValue({ status: "active", items: { data: [] } } as never);
    const cancel = vi.spyOn(stripe().subscriptions, "cancel").mockResolvedValue({} as never);
    await db.membership.update({ where: { id: musaId }, data: { subscriptionId: `sub_s_${run}`, subscriptionStatus: "active" } });
    await moveMember(admin, groupId, musaId, "suspend", "Rude in the chat");
    expect(update).not.toHaveBeenCalled();
    expect(await stoppedIn(musa, groupId)).toMatchObject({ stillPaying: true });
    // A whole-group suspension pauses everyone, and afterwards theirs carries on again too.
    await moveGroup(admin, groupId, "suspend", "Short check");
    await moveGroup(admin, groupId, "restore", "");
    expect(update.mock.calls.filter((c) => c[0] === `sub_s_${run}`).map((c) => c[1])).toEqual([{ pause_collection: { behavior: "void" } }, { pause_collection: "" }]);
    await moveMember(boss, groupId, musaId, "remove", "Broke the terms");
    expect(cancel).toHaveBeenCalledExactlyOnceWith(`sub_s_${run}`);
    await moveMember(boss, groupId, musaId, "restore", "");
    expect(await stoppedIn(musa, groupId)).toBeNull();
  });

  it("a removed member cannot use an invite link, and can be brought back by staff", async () => {
    await moveMember(boss, groupId, musaId, "remove", "Broke the terms");
    expect((await loadGroup(head, groupId))?.members).toHaveLength(2);
    await expect(createInvite(head, groupId, musa)).rejects.toThrow("cannot be invited again");
    expect(await stoppedIn(musa, groupId)).toMatchObject({ stop: "memberRemoved" });
    await moveMember(boss, groupId, musaId, "restore", "");
    expect(await loadGroup(musa, groupId)).not.toBeNull();
  });

  it("never touches the head, another group's member, or someone who left", async () => {
    const headId = (await loadGroup(head, groupId))!.me.membershipId;
    await expect(moveMember(boss, groupId, headId, "remove", "a good reason")).rejects.toThrow("whole group");
    await expect(moveMember(boss, crypto.randomUUID(), musaId, "remove", "a good reason")).rejects.toThrow("not found");
    await db.membership.update({ where: { id: musaId }, data: { status: "LEFT" } });
    await expect(moveMember(boss, groupId, musaId, "restore", "")).rejects.toThrow("not found");
  });
});

describe("roles the super admin makes", () => {
  const name = `Payments ${run}`.slice(0, 30);

  it("makes a role, gives it by email, changes it and takes it away", async () => {
    const id = await saveCustomRole(boss, null, { name, permissions: ["groups.suspend"] });
    expect((await db.staffRole.findUniqueOrThrow({ where: { id } })).permissions).toEqual(["groups.view", "groups.suspend"]);
    await giveRoleByEmail(boss, ` ${amina.email.toUpperCase()} `, "CUSTOM", id);
    expect(await db.user.findUniqueOrThrow({ where: { id: amina.id } })).toMatchObject({ platformRole: "CUSTOM", staffRoleId: id });
    expect((await staffTeam(boss)).people.map((p) => p.id)).toContain(amina.id);
    await expect(deleteCustomRole(boss, id)).rejects.toThrow("still has this role");

    await saveCustomRole(boss, id, { name, permissions: ["audit.view"] });
    expect((await db.staffRole.findUniqueOrThrow({ where: { id } })).permissions).toEqual(["audit.view"]);
    await setRole(boss, amina.id, "USER");
    expect((await db.user.findUniqueOrThrow({ where: { id: amina.id } })).staffRoleId).toBeNull();
    await deleteCustomRole(boss, id);
    const log = await db.auditLog.findMany({ where: { targetId: id }, orderBy: { at: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["staff.role_created", "staff.role_updated", "staff.role_deleted"]);
  });

  it("refuses bad names, empty roles and people who cannot have one", async () => {
    await expect(saveCustomRole(boss, null, { name: "Super Admin", permissions: ["audit.view"] })).rejects.toThrow("already a role");
    await expect(saveCustomRole(boss, null, { name: "Nothing", permissions: ["staff.manage"] })).rejects.toThrow("Tick at least one");
    await expect(giveRoleByEmail(boss, "nobody@example.test", "ADMIN")).rejects.toThrow("No account");
    await expect(giveRoleByEmail(boss, boss.email, "ADMIN")).rejects.toThrow("your own role");
    await expect(setRole(boss, amina.id, "CUSTOM", crypto.randomUUID())).rejects.toThrow("Choose a role");
  });

  it("is only for the super admin", async () => {
    await expect(saveCustomRole(admin, null, { name: "Mine", permissions: ["groups.remove"] })).rejects.toThrow("Not allowed");
    await expect(giveRoleByEmail(admin, amina.email, "ADMIN")).rejects.toThrow("Not allowed");
    await expect(staffTeam(admin)).rejects.toThrow("Not allowed");
    const sneaky: Viewer = { ...musa, role: "CUSTOM", customRole: { name: "x", permissions: ["staff.manage"] } };
    await expect(giveRoleByEmail(sneaky, amina.email, "ADMIN")).rejects.toThrow("Not allowed");
  });
});
