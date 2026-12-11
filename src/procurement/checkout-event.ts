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
