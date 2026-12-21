import type Stripe from "stripe";

export function paymentState(s: Stripe.Checkout.Session, id: string) {
  if (
    s.livemode !== false ||
    !s.id.startsWith("cs_test_") ||
    s.mode !== "payment" ||
    s.metadata?.assessment !== id ||
    s.metadata?.product !== "savings" ||
    s.amount_total !== 29900 ||
    s.currency !== "usd"
  )
    return "unverified";
  if (s.status === "expired") return "expired";
  if (s.status === "open" && s.payment_status === "unpaid") return "open";
  const intent = s.payment_intent;
  if (
    s.status !== "complete" ||
    s.payment_status !== "paid" ||
    !intent ||
    typeof intent === "string" ||
    intent.status !== "succeeded" ||
    intent.livemode !== false
  )
    return "unverified";
  const charge = intent.latest_charge;
  if (
    !charge ||
    typeof charge === "string" ||
    !charge.paid ||
    charge.disputed ||
    charge.livemode !== false ||
    charge.amount_captured !== 29900 ||
    charge.currency !== "usd" ||
    !Number.isInteger(charge.amount_refunded) ||
    charge.amount_refunded < 0 ||
    charge.amount_refunded > 29900 ||
    (charge.refunded && charge.amount_refunded !== 29900)
  )
    return "unverified";
  if (charge.refunded || charge.amount_refunded >= 29900) return "refunded";
  return charge.amount_refunded ? "partial" : "paid";
}

export function refundCents(session: Stripe.Checkout.Session) {
  const intent = session.payment_intent;
  const charge = intent && typeof intent !== "string" && intent.latest_charge;
  if (!charge || typeof charge === "string") return null;
  return charge.amount_refunded;
}

export async function eventObservation(
  event: Stripe.Event,
  stripe: Stripe,
  findSession: (id: string) => Promise<string | null>,
) {
  if (event.livemode !== false) return null;
  let metadata: Stripe.Metadata | null;
  let sessionId: string | undefined;
  let intentId: string | undefined;
  switch (event.type) {
    case "checkout.session.completed":
      metadata = event.data.object.metadata;
      sessionId = event.data.object.id;
      break;
    case "charge.refunded":
    case "refund.created":
    case "refund.updated":
    case "refund.failed": {
      const pi = event.data.object.payment_intent;
      if (!pi) return null;
      intentId = typeof pi === "string" ? pi : pi.id;
      const intent = await stripe.paymentIntents.retrieve(intentId);
      if (intent.livemode !== false || intent.id !== intentId) return null;
      metadata = intent.metadata;
      break;
    }
    default:
      return null;
  }
  const id = metadata?.assessment;
  if (
    metadata?.product !== "savings" ||
    !id ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
  )
    return null;
  const stored = await findSession(id);
  if (!stored) throw Error("Order pending");
  if (sessionId && sessionId !== stored) return null;
  const session = await stripe.checkout.sessions.retrieve(stored, {
    expand: ["payment_intent.latest_charge"],
  });
  if (
    session.id !== stored ||
    (intentId &&
      (typeof session.payment_intent === "string" ||
        session.payment_intent?.id !== intentId))
  )
    return null;
  const state = paymentState(session, id);
  if (state !== "paid" && state !== "partial" && state !== "refunded")
    throw Error("Payment not verified");
  return {
    event_id: event.id,
    assessment_id: id,
    event_type: event.type,
    observed_status: state,
    refunded_cents: refundCents(session),
  };
}
