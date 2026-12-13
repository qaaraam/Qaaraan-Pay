import Stripe from "stripe";
import { handleStripeEvent, stripe } from "@/lib/billing";

// Stripe tells the app about payments here: renewals, failed cards, cancellations.
// Every message is checked with the webhook secret; anything unsigned is refused.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new Response("Payments are not set up.", { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("No signature.", { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch {
    return new Response("Bad signature.", { status: 400 });
  }
  await handleStripeEvent(event);
  return Response.json({ received: true });
}
