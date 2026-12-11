"use server";

import { redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { preparePaidOrderDraft } from "@/src/procurement/paid-order-research";
import { runPaidOrderWorkflow } from "@/src/procurement/paid-order-workflow";
import { reportHasReviewedCitation } from "@/src/procurement/sourcing-workflow";
import { researchDraftsEnabled, sourcingWorkflowsEnabled } from "@/src/procurement/portal-config";
import { portalServerDatabase } from "@/src/procurement/portal-database";

export async function saveFulfillment(orderId: string, intent: "start" | "draft" | "workflow" | "publish", page: number, form: FormData) {
  const reviewer = await requireFulfillmentStaff(true);

  const returnTo = (result: string) => redirect(`/portal/staff?page=${page}&result=${result}#order-${orderId}`);
  const database = portalServerDatabase();
  if (!database || !isUuid(orderId) || !["start", "draft", "workflow", "publish"].includes(intent)) {
    redirect("/portal/staff?result=failed");
  }

  const draftsEnabled = researchDraftsEnabled();
  const workflowEnabled = sourcingWorkflowsEnabled();
  if (intent === "workflow") {
    if (!workflowEnabled) returnTo("failed");
    returnTo(await runPaidOrderWorkflow(database, orderId, form));
    return;
  }
  if (workflowEnabled && intent !== "publish") returnTo("workflow_input");
  if (intent === "draft" && !draftsEnabled) returnTo("failed");
  if (draftsEnabled && (intent === "start" || intent === "draft")) {
    const { result } = await preparePaidOrderDraft(database, orderId, intent === "start" ? "queued" : "in_progress");
    returnTo(result);
    return;
  }

  const report = form.get("report");
  const reportText = typeof report === "string" ? report.trim() : "";
  if (intent === "publish" && (!reportText || reportText.length > 60_000 || reportText.includes("\0"))) {
    returnTo("invalid");
  }

  let approvedWorkflow;
  if (workflowEnabled) {
    const { data, error } = await database.from("procurement_report_orders")
      .select("research_workflow")
      .eq("id", orderId)
      .eq("fulfillment_status", "in_progress")
      .not("paid_at", "is", null)
    .is("refund_status", null)
    .or("manual_refund_status.is.null,manual_refund_status.eq.partial")
      .maybeSingle();
    if (error) returnTo("failed");
    const workflow = data?.research_workflow;
    const reviewedSources = workflow?.research?.filter((lead: { origin: string }) => lead.origin === "staff");
    if (!workflow?.runId || form.get("workflowRunId") !== workflow.runId || form.get("reviewed") !== "on" || !reportHasReviewedCitation(reportText, reviewedSources ?? [])) {
      returnTo("quality_hold");
    }
    approvedWorkflow = {
      ...workflow,
      quality: { ...workflow.quality, status: "approved", reviewerId: reviewer.id, approvedAt: new Date().toISOString() },
    };
  }

  const updates = intent === "start" ? { fulfillment_status: "in_progress" } : {
    fulfillment_status: "delivered",
    report_text: reportText,
    report_delivered_at: new Date().toISOString(),
    ...(draftsEnabled && { research_draft: null }),
    ...(approvedWorkflow && { research_workflow: approvedWorkflow }),
  };

  const write = database.from("procurement_report_orders")
    .update(updates)
    .eq("id", orderId)
    .not("paid_at", "is", null)
    .is("refund_status", null)
    .or("manual_refund_status.is.null,manual_refund_status.eq.partial")
    .eq("fulfillment_status", intent === "start" ? "queued" : "in_progress");
  const sameRun = approvedWorkflow ? write.eq("research_workflow->>runId", approvedWorkflow.runId) : write;
  const { data, error } = await sameRun.select("id").maybeSingle();

  returnTo(error ? "failed" : !data ? "changed" : intent === "start" ? "started" : "published");
}
