import "server-only";
import { database, gateway } from "./server";
import { verified, priceCents } from "./model";
import { analyze } from "@/src/procurement/increase";
import type { Fields } from "./model";

export type Report = {
  weights: number[];
  changes: number[];
  opening: number;
  notes: string;
};
export function calculate(b: Fields, r: Report) {
  if (
    !r ||
    !Array.isArray(r.weights) ||
    !Array.isArray(r.changes) ||
    typeof r.notes !== "string" ||
    !r.notes.trim() ||
    r.notes.length > 1000
  )
    return null;
  return analyze(
    +b.price,
    +b.units,
    +b.increase,
    r.weights,
    r.changes,
    r.opening,
  );
}
export async function reconcile(id: string, session: string) {
  const stripe = gateway(true);
  if (!stripe || !session?.startsWith("cs_test_"))
    throw Error("Test session unavailable");
  const s = await stripe.checkout.sessions.retrieve(session);
  if (
    s.id !== session ||
    !verified(s, id) ||
    s.status !== "complete" ||
    s.payment_status !== "paid" ||
    typeof s.payment_intent !== "string"
  )
    throw Error("Payment unverified");
  let refunded = 0;
  for await (const refund of stripe.refunds.list({
    payment_intent: s.payment_intent,
    limit: 100,
  })) {
    if (refund.payment_intent !== s.payment_intent || refund.currency !== "usd")
      throw Error("Refund mismatch");
    if (refund.status === "succeeded") refunded += refund.amount;
    else if (!["failed", "canceled"].includes(refund.status || ""))
      throw Error("Refund under review");
  }
  if (!Number.isSafeInteger(refunded) || refunded < 0 || refunded > priceCents)
    throw Error("Refund invalid");
  const { data, error } = await database()
    .from("kk_price_test")
    .update({ refunded, intent: s.payment_intent })
    .eq("id", id)
    .eq("session_id", session)
    .not("paid_at", "is", null)
    .lte("refunded", refunded)
    .select("refunded")
    .single();
  if (error || !data) throw Error("Payment status unavailable");
  return refunded;
}
