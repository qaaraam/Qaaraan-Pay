import "server-only";
import Stripe from "stripe";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";

/**
 * Fees, through Stripe. The app never holds or moves savings: Stripe takes only
 * the odayga's £10 (once) and each member's £1 a month.
 *
 * With no STRIPE_SECRET_KEY, billing is off and everything is free (test mode).
 */

export const FEE_PENCE = 1000;
export const MONTHLY_PENCE = 100;
export const GRACE_DAYS = 7;
const dayMs = 86_400_000;

export function billingOn() {
  return !!process.env.STRIPE_SECRET_KEY;
}

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new GroupError("Payments are not set up yet.");
  client ??= new Stripe(key);
  return client;
}

export function addMonth(from: Date) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + 1);
  return d;
}

// ---------- who may use the group ----------

export type Access =
  | { state: "odayga" }
  | { state: "off" }
  | { state: "paid"; until: Date }
  | { state: "free"; until: Date }
  | { state: "due"; payBy: Date }
  | { state: "paused"; since: Date };

const COVERED = new Set(["active", "trialing", "past_due"]);

/**
 * A member's access. The free month counts from when the group opened; someone who joins later
 * pays from the day they join. After that, 7 days' grace, then the member is paused (records kept).
 */
export function memberAccess(m: {
  role: "ODAYGA" | "MEMBER";
  billing: boolean;
  freeUntil: Date;
  joinedAt: Date;
  paidUntil: Date | null;
  subscriptionStatus: string | null;
  now?: Date;
}): Access {
  const now = m.now ?? new Date();
  if (m.role === "ODAYGA") return { state: "odayga" };
  if (!m.billing) return { state: "off" };
  if (m.paidUntil && m.paidUntil > now && COVERED.has(m.subscriptionStatus ?? "")) return { state: "paid", until: m.paidUntil };
  const due = new Date(Math.max(m.freeUntil.getTime(), m.joinedAt.getTime(), m.paidUntil?.getTime() ?? 0));
  if (now < due) return { state: "free", until: due };
  const payBy = new Date(due.getTime() + GRACE_DAYS * dayMs);
  if (now < payBy) return { state: "due", payBy };
  return { state: "paused", since: payBy };
}

/** The group needs its £10 before people can be invited. */
export function feeDue(group: { feePaidAt: Date | null }) {
  return billingOn() && !group.feePaidAt;
}

// ---------- starting a payment ----------

async function customerFor(viewer: Viewer) {
  const user = await db.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { stripeCustomerId: true } });
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const customer = await stripe().customers.create({ email: viewer.email, name: viewer.name, metadata: { userId: viewer.id } });
  await db.user.update({ where: { id: viewer.id }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

/** Stripe Checkout for the odayga's £10. Returns the page to send them to. */
export async function startFeeCheckout(viewer: Viewer, groupId: string, base: string) {
  const group = await db.group.findUnique({ where: { id: groupId } });
  if (!group || group.odaygaId !== viewer.id) throw new GroupError("Only the odayga can do this.");
  if (group.suspendedAt || group.removedAt) throw new GroupError("This group is stopped by Qaaraan Pay. Contact support.");
  if (group.feePaidAt) throw new GroupError("The £10 is already paid.");
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer: await customerFor(viewer),
    client_reference_id: groupId,
    metadata: { kind: "fee", groupId, userId: viewer.id },
    line_items: [
      {
        quantity: 1,
        price_data: { currency: "gbp", unit_amount: FEE_PENCE, product_data: { name: "Qaaraan Pay: open a savings group (one-off)" } },
      },
    ],
    success_url: `${base}/groups/${groupId}/billing/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/groups/${groupId}`,
  });
  return session.url!;
}

/** Stripe Checkout for a member's £1 a month. Free time left is kept as a trial, so nobody pays early. */
export async function startMemberCheckout(viewer: Viewer, groupId: string, base: string) {
  const membership = await db.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } }, include: { group: true } });
  if (!membership || membership.status !== "ACTIVE") throw new GroupError("You are not in this group.");
  if (membership.suspendedAt || membership.group.suspendedAt || membership.group.removedAt) throw new GroupError("This group is stopped by Qaaraan Pay. Contact support.");
  if (membership.role === "ODAYGA") throw new GroupError("The odayga does not pay the £1 a month.");
  const access = memberAccess({ ...membership, freeUntil: membership.group.freeUntil, billing: true });
  if (access.state === "paid") throw new GroupError("You have already paid.");

  // Stripe needs a trial to end at least 2 days from now.
  const trialEnd = access.state === "free" && access.until.getTime() > Date.now() + 2 * dayMs ? Math.floor(access.until.getTime() / 1000) : undefined;
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: await customerFor(viewer),
    client_reference_id: membership.id,
    metadata: { kind: "member", groupId, membershipId: membership.id, userId: viewer.id },
    subscription_data: { metadata: { groupId, membershipId: membership.id }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "gbp",
          unit_amount: MONTHLY_PENCE,
          recurring: { interval: "month" },
          product_data: { name: "Qaaraan Pay: group membership" },
        },
      },
    ],
    success_url: `${base}/groups/${groupId}/billing/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/groups/${groupId}`,
  });
  return session.url!;
}

/** Stripe's own page where a member changes their card or stops paying. */
export async function billingPortal(viewer: Viewer, groupId: string, base: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { stripeCustomerId: true } });
  if (!user.stripeCustomerId) throw new GroupError("You have no payments yet.");
  const portal = await stripe().billingPortal.sessions.create({ customer: user.stripeCustomerId, return_url: `${base}/groups/${groupId}` });
  return portal.url;
}

// ---------- what Stripe tells us ----------

type CheckoutLike = Pick<Stripe.Checkout.Session, "id" | "mode" | "payment_status" | "status" | "metadata" | "customer"> & {
  subscription: string | { id: string } | null;
};
type SubscriptionLike = {
  id: string;
  status: string;
  metadata: Record<string, string> | null;
  trial_end: number | null;
  items: { data: { current_period_end: number }[] };
};

/** Records a finished checkout. Safe to run more than once for the same session. */
export async function applyCheckoutSession(session: CheckoutLike, getSubscription?: (id: string) => Promise<SubscriptionLike>) {
  const meta = session.metadata ?? {};
  if (session.status !== "complete") return;
  if (meta.kind === "fee" && session.mode === "payment" && session.payment_status === "paid" && meta.groupId) {
    const now = new Date();
    // The free month counts from when the group is really open, the day the £10 is paid.
    const updated = await db.group.updateMany({
      where: { id: meta.groupId, feePaidAt: null },
      data: { feePaidAt: now, feeCheckoutId: session.id, freeUntil: addMonth(now) },
    });
    if (updated.count) {
      await db.feePayment.createMany({ data: [{ id: session.id, kind: "GROUP", pence: FEE_PENCE, groupId: meta.groupId, paidAt: now }], skipDuplicates: true });
    }
    if (updated.count) await audit({ action: "billing.fee_paid", actorId: meta.userId ?? null, targetType: "group", targetId: meta.groupId });
    return;
  }
  if (meta.kind === "member" && session.mode === "subscription" && session.subscription) {
    const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const sub = getSubscription ? await getSubscription(id) : ((await stripe().subscriptions.retrieve(id)) as unknown as SubscriptionLike);
    // "paid" means the first £1 was taken; a checkout that only starts a free trial is "no_payment_required".
    await applySubscription(sub, { paid: session.payment_status === "paid" });
  }
}

const ENDED = new Set(["canceled", "incomplete_expired"]);

/**
 * Cancels a member's £1 a month at Stripe, for someone who leaves, is removed or becomes the odayga.
 * Runs before our own change, and is safe to run twice: if Stripe fails, nothing is half done.
 * Time already paid for is kept (paidUntil), in case they come back.
 */
export async function stopMonthly(m: { id: string; subscriptionId: string | null; subscriptionStatus: string | null }) {
  if (!billingOn() || !m.subscriptionId || ENDED.has(m.subscriptionStatus ?? "")) return;
  try {
    await stripe().subscriptions.cancel(m.subscriptionId);
  } catch (error) {
    // Stripe no longer has it: it was already cancelled, which is what we want.
    if ((error as { code?: string }).code !== "resource_missing") {
      console.error(`[stripe] cancel failed: ${(error as Error).message}`);
      throw new GroupError("Stripe did not answer, so nothing was changed. Try again in a minute.");
    }
  }
  await db.membership.update({ where: { id: m.id }, data: { subscriptionStatus: "canceled" } });
}

/**
 * Keeps a member's subscription status in step with Stripe.
 * `paidUntil` moves forward ONLY when money was really taken (`paid`): a paid invoice, or a Checkout
 * that Stripe marks as paid. A trial, a renewal that has not been paid yet, or a failed charge never
 * moves it, because Stripe moves its billing period forward before the card is charged.
 */
export async function applySubscription(sub: SubscriptionLike, opts: { paid?: boolean } = {}) {
  const membershipId = sub.metadata?.membershipId;
  if (!membershipId) return;
  const periodEnd = opts.paid ? Math.max(0, ...sub.items.data.map((i) => i.current_period_end)) : 0;
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired" || sub.status === "unpaid";
  const membership = await db.membership.findUnique({ where: { id: membershipId } });
  if (!membership) return;
  // Only the member's newest subscription counts.
  if (membership.subscriptionId && membership.subscriptionId !== sub.id && ended) return;
  await db.membership.update({
    where: { id: membershipId },
    data: {
      subscriptionId: sub.id,
      subscriptionStatus: sub.status,
      paidUntil: periodEnd && (!membership.paidUntil || periodEnd * 1000 > membership.paidUntil.getTime()) ? new Date(periodEnd * 1000) : membership.paidUntil,
    },
  });
  await audit({ action: "billing.member_status", actorId: null, targetType: "group", targetId: membership.groupId, detail: { status: sub.status } });
  // They left, were removed or became the odayga while the payment page was still open: do not keep charging them.
  if (membership.status !== "ACTIVE" || membership.role === "ODAYGA") await stopMonthly({ id: membershipId, subscriptionId: sub.id, subscriptionStatus: sub.status });
}

/** A Stripe webhook event, handled once. */
export async function handleStripeEvent(event: Stripe.Event) {
  const fresh = await db.stripeEvent.createMany({ data: [{ id: event.id, type: event.type }], skipDuplicates: true });
  if (!fresh.count) return;
  try {
    await applyEvent(event);
  } catch (error) {
    // Forget the event so Stripe's retry is handled, not skipped.
    await db.stripeEvent.deleteMany({ where: { id: event.id } });
    throw error;
  }
}

async function applyEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await applyCheckoutSession(event.data.object as unknown as CheckoutLike);
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await applySubscription(event.data.object as unknown as SubscriptionLike);
      break;
    case "invoice.payment_failed": {
      const invoice = event.data.object as unknown as { parent?: { subscription_details?: { subscription?: string } } };
      const id = invoice.parent?.subscription_details?.subscription;
      const membership = id ? await db.membership.findUnique({ where: { subscriptionId: id }, select: { id: true } }) : null;
      if (membership) {
        const { noticePaymentFailed } = await import("@/lib/notices");
        await noticePaymentFailed(membership.id);
      }
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object as unknown as { id: string; amount_paid?: number; parent?: { subscription_details?: { subscription?: string } } };
      const id = invoice.parent?.subscription_details?.subscription;
      // A £0 invoice (the start of a free trial) is not a payment.
      if (!id) break;
      const pence = invoice.amount_paid ?? 0;
      const sub = (await stripe().subscriptions.retrieve(id)) as unknown as SubscriptionLike;
      await applySubscription(sub, { paid: pence > 0 });
      const { groupId, membershipId } = sub.metadata ?? {};
      if (pence > 0 && groupId) {
        const paidAt = new Date(event.created * 1000);
        await db.feePayment.createMany({ data: [{ id: invoice.id, kind: "MONTHLY", pence, groupId, membershipId, paidAt }], skipDuplicates: true });
      }
      break;
    }
  }
}

/** After Checkout, Stripe sends the person back here. Checks the session belongs to them, then records it. */
export async function confirmReturn(viewer: Viewer, groupId: string, sessionId: string) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  const user = await db.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { stripeCustomerId: true } });
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (!customer || customer !== user.stripeCustomerId || session.metadata?.groupId !== groupId) return false;
  await applyCheckoutSession(session as unknown as CheckoutLike);
  return session.status === "complete";
}
