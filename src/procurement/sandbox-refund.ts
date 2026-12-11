import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { testCheckoutProduct, testSessionId } from "./checkout-event.ts";
import { reportCurrency, reportPriceCents } from "./report-pricing.ts";

export async function refundNoMatchOrder(
  database: SupabaseClient,
  stripe: Stripe,
  orderId: string,
  reviewerId: string,
  approval: { runId: string; reason: string } | null,
) {
  const orders = () => database.from("procurement_report_orders");
  const { data: order, error } = await orders()
    .select("project_id,stripe_session_id,amount_cents,currency,refund_status,manual_refund_status,stripe_refund_id,research_workflow")
    .eq("id", orderId).eq("fulfillment_status", "in_progress").not("paid_at", "is", null).maybeSingle();
  if (error) return "failed";
  if (!order || order.manual_refund_status || !testSessionId.test(order.stripe_session_id ?? "") ||
      order.amount_cents !== reportPriceCents || order.currency !== reportCurrency ||
      order.research_workflow?.quality?.status !== "no_leads" || order.research_workflow?.research?.length !== 0) return "refund_ineligible";
  if (order.refund_status === "succeeded") return "refund_succeeded";

  if (!order.refund_status) {
    if (!approval || approval.runId !== order.research_workflow.runId || !approval.reason ||
        approval.reason.length > 1000 || approval.reason.includes("\0")) return "refund_ineligible";
    const { data: claim, error: claimError } = await orders().update({
      refund_status: "pending",
      refund_approved_at: new Date().toISOString(),
      refund_approved_by: reviewerId,
      refund_review_note: approval.reason,
    }).eq("id", orderId).eq("fulfillment_status", "in_progress").is("refund_status", null).is("manual_refund_status", null)
      .eq("research_workflow->>runId", approval.runId).select("id").maybeSingle();
    if (claimError) return "failed";
    if (!claim) return "changed";
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
    if (session.livemode || session.status !== "complete" || session.payment_status !== "paid" ||
        session.amount_total !== order.amount_cents || session.currency !== order.currency || !intentId ||
        session.client_reference_id !== orderId || session.metadata?.order_id !== orderId ||
        session.metadata?.project_id !== order.project_id || session.metadata?.product !== testCheckoutProduct) {
      return "refund_review";
    }
    const refunds = await stripe.refunds.list({ payment_intent: intentId, limit: 2 });
    if (refunds.has_more || refunds.data.length > 1 ||
        (refunds.data.length && refunds.data[0].metadata?.kk_order_id !== orderId)) return "refund_review";
    const prior = refunds.data[0];
    if (order.stripe_refund_id && prior?.id !== order.stripe_refund_id) return "refund_review";
    const refund = prior ?? await stripe.refunds.create({
      payment_intent: intentId, amount: order.amount_cents, metadata: { kk_order_id: orderId },
    }, { idempotencyKey: `kk-sandbox-no-match-${orderId}` });
    if (refund.amount !== order.amount_cents || refund.currency !== order.currency) return "refund_review";
    const status = refund.status === "succeeded" ? "succeeded"
      : refund.status === "pending" || refund.status === "requires_action" ? "pending" : "review";
    const { error: writeError } = await orders().update({ refund_status: status, stripe_refund_id: refund.id })
      .eq("id", orderId).in("refund_status", ["pending", "review"]);
    if (writeError) return "refund_review";
    return `refund_${status}`;
  } catch {
    return "refund_review";
  }
}
