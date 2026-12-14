import type Stripe from "stripe";
import { reportCurrency, reportPriceCents } from "./report-pricing.ts";

export const testCheckoutProduct = "kk_supplier_discovery_test";
export const liveCheckoutProduct = "kk_supplier_discovery";
export const liveSessionId = /^cs_live_[A-Za-z0-9_]+$/;
export const testSessionId = /^cs_test_[A-Za-z0-9_]+$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function paidTestSession(event: Stripe.Event) {
  return paidReportSession(event, false);
}

export function paidReportSession(event: Stripe.Event, live: boolean) {
  if (event.livemode !== live || event.type !== "checkout.session.completed") return null;
  const session = event.data.object;
  const order = session.metadata?.order_id;
  const project = session.metadata?.project_id;

  if (session.object !== "checkout.session" || session.livemode !== live ||
      !(live ? liveSessionId : testSessionId).test(session.id) || session.mode !== "payment" ||
      session.status !== "complete" || session.payment_status !== "paid" ||
      session.amount_total !== reportPriceCents || session.currency !== reportCurrency ||
      session.metadata?.product !== (live ? liveCheckoutProduct : testCheckoutProduct) ||
      !order || !uuid.test(order) || session.client_reference_id !== order ||
      !project || !uuid.test(project)) return null;

  return { order, project, session: session.id, event: event.id };
}

// A completed session can still be waiting for its webhook. Never replace it.
export function canReplaceSession(session: Pick<Stripe.Checkout.Session,
  "id" | "status" | "payment_status" | "livemode" | "client_reference_id" | "metadata">,
  order: { id: string; project_id: string; stripe_session_id: string }, live: boolean) {
  return session.id === order.stripe_session_id && session.livemode === live &&
    session.status === "expired" && session.payment_status === "unpaid" &&
    session.client_reference_id === order.id && session.metadata?.order_id === order.id &&
    session.metadata?.project_id === order.project_id &&
    session.metadata?.product === (live ? liveCheckoutProduct : testCheckoutProduct);
}
