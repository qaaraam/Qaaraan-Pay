import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { applySubscription, stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { createGroup, createInvite, handOver, joinGroup, keepHead, leaveGroup, loadGroup, pausedIn, removeMember } from "@/lib/groups";
import { decideProof, entryHistory, groupMoney, listProofs, memberReference, submitProof, undoProof, uploadStatement } from "@/lib/money";
import { finishHeadChange, moveMember, staffGroup, startHeadChange, stopHeadChange } from "@/lib/staff-groups";

const viewerNow = vi.hoisted(() => ({ session: null as unknown }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
}));

const day = 86_400_000;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
let n = 0;

async function person(name: string, role: Viewer["role"] = "USER"): Promise<Viewer> {
  const id = `${name.toLowerCase()}-f${Date.now()}-${n++}`;
  const user = await db.user.create({ data: { id, name, email: `${id}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role } });
  return { id, email: user.email, name, role, twoFactorEnabled: true };
}

let head: Viewer, amina: Viewer, musa: Viewer, boss: Viewer;
let groupId: string, aminaId: string, musaId: string;
const row = (id: string) => db.membership.findUniqueOrThrow({ where: { id } });
const group = () => db.group.findUniqueOrThrow({ where: { id: groupId } });
const stripeOn = () => (process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only");

beforeEach(async () => {
  [head, amina, musa, boss] = [await person("Hodan"), await person("Amina"), await person("Musa"), await person("Boss", "SUPER_ADMIN")];
  groupId = await createGroup(head, { name: "Secret Well Fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(head, groupId, amina), true);
  await joinGroup(musa, await createInvite(head, groupId, musa), true);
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

describe("the £1 a month stops with the membership", () => {
  const paying = async () => {
    stripeOn();
    await db.group.update({ where: { id: groupId }, data: { feePaidAt: new Date(), freeUntil: new Date(Date.now() - 40 * day) } });
    await db.membership.update({ where: { id: aminaId }, data: { subscriptionId: `sub_${aminaId}`, subscriptionStatus: "active", paidUntil: new Date(Date.now() + 10 * day) } });
    return vi.spyOn(stripe().subscriptions, "cancel").mockResolvedValue({} as never);
  };

  it("when they leave, keeping the time they paid for", async () => {
    const cancel = await paying();
    await leaveGroup(amina, groupId);
    expect(cancel).toHaveBeenCalledExactlyOnceWith(`sub_${aminaId}`);
    const after = await row(aminaId);
    expect(after).toMatchObject({ status: "LEFT", subscriptionStatus: "canceled" });
    expect(after.paidUntil!.getTime()).toBeGreaterThan(Date.now());
  });

  it("when they are removed", async () => {
    const cancel = await paying();
    await removeMember(head, groupId, aminaId, "Moved away");
    expect(cancel).toHaveBeenCalledOnce();
    expect(await row(aminaId)).toMatchObject({ status: "REMOVED", subscriptionStatus: "canceled" });
  });

  it("when they become the head, and the old head gets 7 days instead of being shut out", async () => {
    const cancel = await paying();
    await handOver(head, groupId, aminaId);
    expect(cancel).toHaveBeenCalledOnce();
    expect((await group()).odaygaId).toBe(amina.id);
    expect((await loadGroup(head, groupId))!.me.role).toBe("MEMBER");
    expect(await pausedIn(head, groupId)).toBeNull();
  });

  it("changes nothing if Stripe does not answer", async () => {
    (await paying()).mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(leaveGroup(amina, groupId)).rejects.toThrow("nothing was changed");
    await expect(removeMember(head, groupId, aminaId, "Moved away")).rejects.toThrow("nothing was changed");
    await expect(handOver(head, groupId, aminaId)).rejects.toThrow("nothing was changed");
    expect(await row(aminaId)).toMatchObject({ status: "ACTIVE", role: "MEMBER", subscriptionStatus: "active" });
    expect((await group()).odaygaId).toBe(head.id);
  });

  it("carries on if Stripe had already ended it", async () => {
    (await paying()).mockRejectedValue(Object.assign(new Error("gone"), { code: "resource_missing" }));
    await leaveGroup(amina, groupId);
    expect(await row(aminaId)).toMatchObject({ status: "LEFT", subscriptionStatus: "canceled" });
  });

  it("does not call Stripe for someone who never paid, or while payments are off", async () => {
    const cancel = await paying();
    await leaveGroup(musa, groupId);
    delete process.env.STRIPE_SECRET_KEY;
    await leaveGroup(amina, groupId);
    expect(cancel).not.toHaveBeenCalled();
  });

  it("lets a paused member leave, but not one our staff suspended", async () => {
    await paying();
    await db.membership.update({ where: { id: musaId }, data: { joinedAt: new Date(Date.now() - 30 * day) } });
    expect(await loadGroup(musa, groupId)).toBeNull();
    expect(await pausedIn(musa, groupId)).not.toBeNull();
    await leaveGroup(musa, groupId);
    expect((await row(musaId)).status).toBe("LEFT");

    await db.membership.update({ where: { id: aminaId }, data: { suspendedAt: new Date() } });
    await expect(leaveGroup(amina, groupId)).rejects.toThrow("not in this group");
    await expect(leaveGroup(head, groupId)).rejects.toThrow("Hand the group over");
  });

  it("cancels a payment that was finished after they left", async () => {
    const cancel = await paying();
    await leaveGroup(musa, groupId);
    await applySubscription({
      id: `sub_late_${musaId}`, status: "active", metadata: { groupId, membershipId: musaId },
      items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86_400 }] },
    } as unknown as Stripe.Subscription);
    expect(cancel).toHaveBeenCalledExactlyOnceWith(`sub_late_${musaId}`);
    expect((await row(musaId)).subscriptionStatus).toBe("canceled");
  });
});

describe("undoing a proof accepted by mistake", () => {
  const today = new Date().toISOString().slice(0, 10);
  const money = async () => groupMoney((await loadGroup(head, groupId))!);
  const accepted = async () => {
    await submitProof(amina, groupId, { amount: "50", paidOn: today, note: "", file: { name: "r.png", bytes: PNG } });
    const proofId = (await listProofs(head, (await loadGroup(head, groupId))!)).find((p) => p.status === "PENDING")!.id;
    await decideProof(head, groupId, proofId, "accept", "");
    return { proofId, entry: (await money()).entries.find((e) => e.source === "PROOF")! };
  };

  it("takes the money out, shows everyone, and lets the head decide again", async () => {
    const { proofId, entry } = await accepted();
    expect((await money()).balance).toBe(5000);
    await expect(undoProof(amina, groupId, entry.id)).rejects.toThrow();
    await undoProof(head, groupId, entry.id);
    const after = await money();
    expect(after.balance).toBe(0);
    expect(after.entries.find((e) => e.id === entry.id)).toMatchObject({ amount: 0, description: expect.stringContaining("Cancelled (was £50.00)") });
    expect(JSON.stringify(await entryHistory((await loadGroup(musa, groupId))!, entry.id))).toContain("£50.00");
    expect((await db.proof.findUniqueOrThrow({ where: { id: proofId } })).status).toBe("PENDING");
    expect(await db.auditLog.count({ where: { action: "proof.undone", targetId: groupId } })).toBe(1);

    await expect(undoProof(head, groupId, entry.id)).rejects.toThrow("not found");
    await decideProof(head, groupId, proofId, "accept", "");
    expect((await money()).balance).toBe(5000);
  });

  it("cannot be done once the bank has shown the payment", async () => {
    const { entry } = await accepted();
    const uk = today.split("-").reverse().join("/");
    await uploadStatement(head, groupId, { name: "s.csv", text: `Date,Description,Amount,Balance\n${uk},AMINA,50.00,50.00` });
    await expect(undoProof(head, groupId, entry.id)).rejects.toThrow("already shown");
    expect((await money()).balance).toBe(5000);
  });
});

describe("a new head when the head cannot be reached", () => {
  const over = () => db.group.update({ where: { id: groupId }, data: { newHeadFrom: new Date(Date.now() - 1000) } });

  it("waits 7 days, tells the group, then changes the head", async () => {
    await startHeadChange(boss, groupId, aminaId, "Head has died");
    expect((await loadGroup(musa, groupId))!.takeover).toMatchObject({ name: "Amina" });
    expect((await staffGroup(boss, groupId))!.headChange).toMatchObject({ member: memberReference(aminaId), ready: false });
    await expect(finishHeadChange(boss, groupId)).rejects.toThrow("to answer");
    await over();
    await finishHeadChange(boss, groupId);
    expect(await group()).toMatchObject({ odaygaId: amina.id, newHeadId: null, newHeadFrom: null });
    expect((await loadGroup(amina, groupId))!.me.role).toBe("ODAYGA");
    expect((await loadGroup(head, groupId))!.me.role).toBe("MEMBER");
    await expect(finishHeadChange(boss, groupId)).rejects.toThrow("already changed");
  });

  it("is stopped by the head, even without two-step login, and by nobody else in the group", async () => {
    await startHeadChange(boss, groupId, aminaId, "Cannot be reached");
    await expect(keepHead(amina, groupId)).rejects.toThrow("Only the odayga");
    await keepHead({ ...head, twoFactorEnabled: false }, groupId);
    expect((await group()).newHeadId).toBeNull();
    await expect(finishHeadChange(boss, groupId)).rejects.toThrow("already changed");
    expect((await group()).odaygaId).toBe(head.id);
  });

  it("is only for staff whose role allows it", async () => {
    for (const role of ["ADMIN", "SUPPORT"] as const) {
      const staff = await person("Staff", role);
      await expect(startHeadChange(staff, groupId, aminaId, "Cannot be reached")).rejects.toThrow("role cannot");
      await expect(stopHeadChange(staff, groupId)).rejects.toThrow("role cannot");
      await expect(finishHeadChange(staff, groupId)).rejects.toThrow("role cannot");
    }
    await expect(startHeadChange(head, groupId, aminaId, "Cannot be reached")).rejects.toThrow("role cannot");
  });

  it("checks the member when it starts and again when it finishes", async () => {
    await expect(startHeadChange(boss, groupId, aminaId, "x")).rejects.toThrow("reason");
    const headId = (await loadGroup(head, groupId))!.me.membershipId;
    await expect(startHeadChange(boss, groupId, headId, "Cannot be reached")).rejects.toThrow("not found");
    await expect(startHeadChange({ ...boss, id: amina.id }, groupId, aminaId, "Cannot be reached")).rejects.toThrow("yourself");
    await createGroup(musa, { name: "Other fund", purpose: "", goal: "" });
    await expect(startHeadChange(boss, groupId, musaId, "Cannot be reached")).rejects.toThrow("already runs another");

    await startHeadChange(boss, groupId, aminaId, "Cannot be reached");
    await expect(startHeadChange(boss, groupId, aminaId, "Cannot be reached")).rejects.toThrow("already changed");
    await over();
    await moveMember(boss, groupId, aminaId, "suspend", "Being checked");
    await expect(finishHeadChange(boss, groupId)).rejects.toThrow("suspended or locked");
    await stopHeadChange(boss, groupId);
    expect(await group()).toMatchObject({ odaygaId: head.id, newHeadId: null });
  });

  it("is dropped when the head hands the group over by themselves", async () => {
    await startHeadChange(boss, groupId, aminaId, "Cannot be reached");
    await handOver(head, groupId, musaId);
    expect(await group()).toMatchObject({ odaygaId: musa.id, newHeadId: null });
  });
});

describe("staff need two-step login", () => {
  it("sends staff without it to switch it on, and still hides the staff area from others", async () => {
    const { auth } = await import("@/lib/auth");
    const { requireStaff } = await import("@/lib/dal");
    vi.spyOn(auth.api, "getSession").mockImplementation((async () => viewerNow.session) as never);
    const signIn = async (v: Viewer, twoFactorEnabled: boolean) => {
      const user = await db.user.update({ where: { id: v.id }, data: { twoFactorEnabled } });
      viewerNow.session = { user, session: { id: "s", userId: v.id } };
    };
    await signIn(boss, false);
    await expect(requireStaff("groups.view")).rejects.toThrow("redirect /account/security?required=staff");
    await signIn(boss, true);
    expect((await requireStaff("groups.view")).id).toBe(boss.id);
    await signIn(amina, false);
    await expect(requireStaff("groups.view")).rejects.toThrow("not found");
  });
});
