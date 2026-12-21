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
    charge.amount_refunded < 0
  )
    return "unverified";
  if (charge.refunded || charge.amount_refunded >= 29900) return "refunded";
  return charge.amount_refunded ? "partial" : "paid";
}
