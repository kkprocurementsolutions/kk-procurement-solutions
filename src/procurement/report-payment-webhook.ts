import { track } from "@/src/growth/server";
import { scheduleNotifications } from "@/src/procurement/notifications-server";
import { paidNotice } from "@/src/procurement/notifications";
import "server-only";

import type Stripe from "stripe";
import { liveCheckoutProduct, liveSessionId, paidReportSession, testCheckoutProduct, testSessionId } from "./checkout-event";
import { reportCurrency, reportPriceCents } from "./report-pricing";
import { reportCheckoutConfig } from "./stripe-checkout";
import { refundAlreadyRecorded } from "./refund-snapshot";

type Config = NonNullable<ReturnType<typeof reportCheckoutConfig>>;

async function recordManualRefund(config: Config, intentId: string, live: boolean, eventCreated: number) {
  const sessions = await config.stripe.checkout.sessions.list({ payment_intent: intentId, limit: 2 });
  const session = sessions.data.find((candidate) => candidate.livemode === live &&
    (live ? liveSessionId : testSessionId).test(candidate.id) &&
    candidate.metadata?.product === (live ? liveCheckoutProduct : testCheckoutProduct));
  if (!session || session.payment_status !== "paid" || session.amount_total !== reportPriceCents ||
      session.currency !== reportCurrency || !session.client_reference_id ||
      session.metadata?.order_id !== session.client_reference_id) return;

  const orders = () => config.database.from("procurement_report_orders");
  const { data: order, error } = await orders().select("id,paid_at,refund_status,manual_refund_status,manual_refund_cents,manual_refund_event_created")
    .eq("stripe_session_id", session.id).eq("project_id", session.metadata.project_id)
    .eq("id", session.client_reference_id).maybeSingle();
  if (error) throw error;
  if (!order || order.refund_status || order.manual_refund_status === "succeeded" || Number(order.manual_refund_event_created) > eventCreated) return;
  if (!order.paid_at) throw new Error("Checkout payment is awaiting its webhook");

  let refunded = 0;
  let pending = false;
  for await (const refund of config.stripe.refunds.list({ payment_intent: intentId, limit: 100 })) {
    if (refund.currency !== reportCurrency) throw new Error("Refund currency mismatch");
    if (refund.status === "succeeded") refunded += refund.amount;
    if (refund.status === "pending" || refund.status === "requires_action") pending = true;
  }
  if (refunded > reportPriceCents) throw new Error("Refund amount mismatch");
  const status = refunded === reportPriceCents ? "succeeded" : pending ? "pending" : refunded > 0 ? "partial" : null;
  if (refundAlreadyRecorded(order, eventCreated, status, refunded)) return;
  const write = orders().update({ manual_refund_status: status, manual_refund_cents: refunded, manual_refund_event_created: eventCreated })
    .eq("manual_refund_cents", order.manual_refund_cents)
    .eq("id", order.id).is("refund_status", null).or("manual_refund_status.is.null,manual_refund_status.neq.succeeded");
  if (order.manual_refund_status === null) write.is("manual_refund_status", null);
  else write.eq("manual_refund_status", order.manual_refund_status);
  const sameSnapshot = order.manual_refund_event_created == null
    ? write.is("manual_refund_event_created", null)
    : write.eq("manual_refund_event_created", order.manual_refund_event_created);
  const result = await sameSnapshot.select("id").maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) {
    const latest = await orders().select("manual_refund_status,manual_refund_cents,manual_refund_event_created,refund_status")
      .eq("id", order.id).single();
    if (latest.error || !refundAlreadyRecorded(latest.data, eventCreated, status, refunded))
      throw new Error("Refund state changed concurrently");
  }
}

export async function handleReportPaymentWebhook(request: Request, live: boolean) {
  const config = reportCheckoutConfig(live, true);
  if (!config) return new Response(null, { status: 404 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });

  let event: Stripe.Event;
  try {
    event = config.stripe.webhooks.constructEvent(await request.text(), signature, config.webhookSecret);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.livemode !== live) return new Response(null, { status: 400 });

  try {
    const payment = paidReportSession(event, live);
    if (payment) {
      const { data, error } = await config.database.from("procurement_report_orders")
        .update({ paid_at: new Date().toISOString(), stripe_event_id: payment.event })
        .eq("id", payment.order).eq("project_id", payment.project).eq("stripe_session_id", payment.session)
        .eq("amount_cents", reportPriceCents).eq("currency", reportCurrency).is("paid_at", null).select("id").maybeSingle();
      if (error) throw error;
      if (live && data) track("Sourcing paid", payment.project, "Sourcing brief");
      if (live && data) scheduleNotifications([paidNotice("sourcing",payment.order)]);
    }
    if (event.type === "refund.created" || event.type === "refund.updated" || event.type === "refund.failed" || event.type === "charge.refunded") {
      const intent = event.data.object.payment_intent;
      const intentId = typeof intent === "string" ? intent : intent?.id;
      if (intentId) await recordManualRefund(config, intentId, live, event.created);
    }
    return new Response(null, { status: 204 });
  } catch {
    console.error("Sourcing report payment status could not be reconciled", event.type, event.id);
    return new Response(null, { status: 503 });
  }
}
