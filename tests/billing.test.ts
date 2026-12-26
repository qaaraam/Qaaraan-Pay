import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { addMonth, applyCheckoutSession, applySubscription, handleStripeEvent, memberAccess } from "@/lib/billing";
import { createGroup, createInvite, joinGroup, loadGroup, pausedIn } from "@/lib/groups";

const run = `b${Date.now()}`;
const day = 86_400_000;

async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}

const billingOn = () => (process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only");
afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
});
afterAll(async () => {
  await db.$disconnect();
});

describe("who may use the group", () => {
  const now = new Date("2027-03-01T12:00:00Z");
  const base = { role: "MEMBER" as const, billing: true, paidUntil: null, subscriptionStatus: null, now };

  it("never charges the odayga, and charges nobody while payments are off", () => {
    expect(memberAccess({ ...base, role: "ODAYGA", freeUntil: now, joinedAt: now }).state).toBe("odayga");
    expect(memberAccess({ ...base, billing: false, freeUntil: new Date(0), joinedAt: new Date(0) }).state).toBe("off");
  });

  it("is free during the group's first month", () => {
    const a = memberAccess({ ...base, freeUntil: new Date(now.getTime() + 5 * day), joinedAt: new Date(now.getTime() - day) });
    expect(a).toMatchObject({ state: "free" });
  });

  it("gives someone who joins after the free month 7 days to pay, then pauses them", () => {
    const joinedAt = new Date(now.getTime() - 3 * day);
    expect(memberAccess({ ...base, freeUntil: new Date(0), joinedAt })).toMatchObject({ state: "due" });
    const late = new Date(now.getTime() - 8 * day);
    expect(memberAccess({ ...base, freeUntil: new Date(0), joinedAt: late })).toMatchObject({ state: "paused" });
  });

  it("counts a paid month, and gives 7 days' grace after a payment fails", () => {
    const paid = { ...base, freeUntil: new Date(0), joinedAt: new Date(0) };
    expect(memberAccess({ ...paid, paidUntil: new Date(now.getTime() + 10 * day), subscriptionStatus: "active" }).state).toBe("paid");
    expect(memberAccess({ ...paid, paidUntil: new Date(now.getTime() - 2 * day), subscriptionStatus: "past_due" }).state).toBe("due");
    expect(memberAccess({ ...paid, paidUntil: new Date(now.getTime() - 9 * day), subscriptionStatus: "canceled" }).state).toBe("paused");
  });

  it("does not count a cancelled subscription as paid", () => {
    const a = memberAccess({ ...base, freeUntil: new Date(0), joinedAt: new Date(0), paidUntil: new Date(now.getTime() + day), subscriptionStatus: "canceled" });
    expect(a.state).not.toBe("paid");
  });
});

describe("the £10 to open a group", () => {
  let odayga: Viewer;
  let groupId: string;

  beforeAll(async () => {
    odayga = await person("Hodan");
    groupId = await createGroup(odayga, { name: "Fee fund", purpose: "", goal: "" });
  });

  it("must be paid before inviting people while payments are on", async () => {
    billingOn();
    expect((await loadGroup(odayga, groupId))!.feeDue).toBe(true);
    await expect(createInvite(odayga, groupId, { name: "Someone", email: "someone@example.test" })).rejects.toThrow("£10");
  });

  it("is recorded once from a finished checkout, and starts the free month that day", async () => {
    const session = { id: `cs_test_${run}`, mode: "payment", payment_status: "paid", status: "complete", customer: "cus_x", subscription: null, metadata: { kind: "fee", groupId } } as const;
    await applyCheckoutSession(session);
    const first = await db.group.findUniqueOrThrow({ where: { id: groupId } });
    expect(first.feePaidAt).not.toBeNull();
    expect(Math.abs(first.freeUntil.getTime() - addMonth(first.feePaidAt!).getTime())).toBeLessThan(1000);
    await applyCheckoutSession(session);
    expect((await db.group.findUniqueOrThrow({ where: { id: groupId } })).feePaidAt).toEqual(first.feePaidAt);
  });

  it("ignores an unpaid or unfinished checkout", async () => {
    const other = await person("Ayan");
    const id = await createGroup(other, { name: "Unpaid fund", purpose: "", goal: "" });
    await applyCheckoutSession({ id: `cs_test_u_${run}`, mode: "payment", payment_status: "unpaid", status: "complete", customer: "cus_y", subscription: null, metadata: { kind: "fee", groupId: id } });
    await applyCheckoutSession({ id: `cs_test_o_${run}`, mode: "payment", payment_status: "paid", status: "open", customer: "cus_y", subscription: null, metadata: { kind: "fee", groupId: id } });
    expect((await db.group.findUniqueOrThrow({ where: { id } })).feePaidAt).toBeNull();
  });

  it("then lets the odayga invite", async () => {
    billingOn();
    await expect(createInvite(odayga, groupId, { name: "Someone", email: "someone@example.test" })).resolves.toBeTypeOf("string");
  });
});

describe("the £1 a month", () => {
  let odayga: Viewer, amina: Viewer;
  let groupId: string;
  let membershipId: string;

  beforeAll(async () => {
    odayga = await person("Sahra");
    amina = await person("Amina");
    groupId = await createGroup(odayga, { name: "Monthly fund", purpose: "", goal: "" });
    await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
    membershipId = (await loadGroup(amina, groupId))!.me.membershipId;
  });

  const sub = (status: string, endsInDays: number) => ({
    id: `sub_${run}`,
    status,
    trial_end: null,
    metadata: { membershipId, groupId },
    items: { data: [{ current_period_end: Math.floor((Date.now() + endsInDays * day) / 1000) }] },
  });

  it("pauses a member whose free time and grace are over, and keeps their records", async () => {
    billingOn();
    await db.group.update({ where: { id: groupId }, data: { feePaidAt: new Date(), freeUntil: new Date(Date.now() - 40 * day) } });
    await db.membership.update({ where: { id: membershipId }, data: { joinedAt: new Date(Date.now() - 40 * day) } });
    expect(await loadGroup(amina, groupId)).toBeNull();
    expect(await pausedIn(amina, groupId)).toMatchObject({ name: "Monthly fund" });
    expect(await loadGroup(odayga, groupId)).not.toBeNull();
    expect((await db.membership.findUniqueOrThrow({ where: { id: membershipId } })).status).toBe("ACTIVE");
  });

  it("lets them back in once Stripe says they paid", async () => {
    billingOn();
    await applySubscription(sub("active", 30), { paid: true });
    const loaded = await loadGroup(amina, groupId);
    expect(loaded?.me.access).toMatchObject({ state: "paid" });
    expect(await pausedIn(amina, groupId)).toBeNull();
  });

  it("never counts a free trial, an unpaid renewal or a failed charge as paid", async () => {
    billingOn();
    const lastPaid = new Date(Date.now() - 2 * day);
    await db.membership.update({ where: { id: membershipId }, data: { paidUntil: lastPaid } });
    // Stripe moves the period on a month before charging; the charge then fails.
    for (const status of ["trialing", "active", "past_due", "canceled"]) {
      await applySubscription(sub(status, 30));
      const m = await db.membership.findUniqueOrThrow({ where: { id: membershipId } });
      expect(m.paidUntil?.getTime()).toBe(lastPaid.getTime());
    }
    expect((await loadGroup(amina, groupId))?.me.access ?? { state: "paused" }).not.toMatchObject({ state: "paid" });
  });

  it("lets Stripe retry a message that failed half-way", async () => {
    billingOn();
    const event = { id: `evt_fail_${run}`, type: "invoice.paid", data: { object: { amount_paid: 100, parent: { subscription_details: { subscription: "sub_x" } } } } } as unknown as Stripe.Event;
    // The fake key cannot reach Stripe, so handling fails; the event must not be marked as done.
    await expect(handleStripeEvent(event)).rejects.toThrow();
    expect(await db.stripeEvent.findUnique({ where: { id: event.id } })).toBeNull();
  });

  it("handles each Stripe message once", async () => {
    billingOn();
    const event = { id: `evt_${run}`, type: "customer.subscription.updated", data: { object: sub("canceled", -10) } } as unknown as Stripe.Event;
    await handleStripeEvent(event);
    expect((await db.membership.findUniqueOrThrow({ where: { id: membershipId } })).subscriptionStatus).toBe("canceled");
    await applySubscription(sub("active", 30), { paid: true });
    await handleStripeEvent(event);
    expect((await db.membership.findUniqueOrThrow({ where: { id: membershipId } })).subscriptionStatus).toBe("active");
  });

  it("does not let an old cancelled subscription undo a newer one", async () => {
    await applySubscription({ ...sub("canceled", -5), id: `sub_old_${run}` });
    expect((await db.membership.findUniqueOrThrow({ where: { id: membershipId } })).subscriptionId).toBe(`sub_${run}`);
  });
});
