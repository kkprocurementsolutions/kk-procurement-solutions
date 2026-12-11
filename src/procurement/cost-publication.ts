import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compareQuotes, withCostAnalysis, type QuoteInput } from "./cost-analysis.ts";
import { reportHasReviewedCitation, type SourcingWorkflowRecord } from "./sourcing-workflow.ts";

export type CostSelection = { rfqId: string; quote: QuoteInput };

export async function prepareCostPublication(db: SupabaseClient, orderId: string, quantity: string, selections: CostSelection[]) {
  if (selections.length !== 2 || selections[0].rfqId === selections[1].rfqId) {
    throw new Error("Choose two different recorded responses.");
  }
  const [orderResult, rfqResult] = await Promise.all([
    db.from("procurement_report_orders").select("report_text,report_delivered_at,research_workflow,stripe_session_id")
      .eq("id", orderId).eq("fulfillment_status", "delivered").not("paid_at", "is", null).maybeSingle(),
    db.from("procurement_rfqs").select("id,citation,send_mode,responded_at,response_text")
      .eq("order_id", orderId).eq("status", "responded").in("id", selections.map(({ rfqId }) => rfqId)),
  ]);
  if (orderResult.error || rfqResult.error) throw new Error("Couldn’t load the approved report and responses.");
  const order = orderResult.data;
  const workflow = order?.research_workflow as SourcingWorkflowRecord | undefined;
  if (!order?.report_text || !order.report_delivered_at || !workflow?.runId || workflow.quality.status !== "approved") {
    throw new Error("An approved, published discovery report is required.");
  }
  const sandbox = order.stripe_session_id?.startsWith("cs_test_");
  const live = order.stripe_session_id?.startsWith("cs_live_");
  const quotes = selections.map(({ rfqId, quote }) => {
    const rfq = rfqResult.data?.find(({ id }) => id === rfqId);
    const supplier = workflow.research.find((lead) => lead.origin === "staff" && lead.citation === rfq?.citation);
    if (!rfq?.response_text || !supplier || !reportHasReviewedCitation(order.report_text, [supplier]) ||
        !((sandbox && rfq.send_mode === "sandbox") || (live && rfq.send_mode === "live"))) {
      throw new Error("Both responses must match cited suppliers and the order’s delivery mode.");
    }
    return { ...quote, supplier: supplier.name, simulated: sandbox === true };
  });
  const comparison = compareQuotes(quantity, quotes);
  const report = withCostAnalysis(order.report_text, comparison);
  const revision = createHash("sha256")
    .update(JSON.stringify([orderId, order.report_delivered_at, workflow.runId, rfqResult.data?.sort((a, b) => a.id.localeCompare(b.id)), quantity, selections, report]))
    .digest("hex");
  return { orderId, order, workflow, comparison, report, revision, quantity, selections, sandbox: sandbox === true };
}

export async function publishCostComparison(
  db: SupabaseClient,
  prepared: Awaited<ReturnType<typeof prepareCostPublication>>,
  reviewerId: string,
) {
  const { orderId, order, workflow, report, quantity, selections, sandbox } = prepared;
  const approvedAt = new Date().toISOString();
  const { data, error } = await db.from("procurement_report_orders").update({
    report_text: report,
    report_delivered_at: approvedAt,
    research_workflow: { ...workflow, negotiation: null, costAnalysis: { quantity, selections, simulated: sandbox, quality: { status: "approved", approvedAt, reviewerId } } },
  }).eq("id", orderId).eq("fulfillment_status", "delivered").not("paid_at", "is", null)
    .eq("report_delivered_at", order.report_delivered_at).eq("research_workflow->>runId", workflow.runId)
    .select("id").maybeSingle();
  if (error || !data) throw new Error("The report couldn’t be published. Reload it and run Quality Control again.");
  return approvedAt;
}
