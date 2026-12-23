"use server";

import { discoveryPdf } from "@/src/procurement/discovery-pdf";
import { prepareEnhanced } from "@/src/procurement/enhanced-report";
import { redirect } from "next/navigation";
import {preferences,publishable,summary,modes} from "@/src/procurement/preferences";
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
  let reportText = typeof report === "string" ? report.trim() : "";
  if(intent==="publish" && process.env.KK_MANUAL_PDF_ENABLED !== "true"){
    const {data,error}=await database.from("paid_order_research_inputs").select("supplier_search,supplier_list").eq("order_id",orderId).maybeSingle();
    const pref=data&&preferences(data);
    if(error||!pref||!publishable(pref,reportText)||(pref.entries.length&&form.get("preferencesReviewed")!=="on"))return returnTo("preference_hold");
    if(pref.mode===modes[1]&&reportText&&!reportText.includes(summary(pref)))reportText+="\n\nResearch coverage\n"+summary(pref);
  }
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

  if (intent === "publish" && process.env.KK_MANUAL_PDF_ENABLED === "true") {
    if (workflowEnabled || /evaluation copy/i.test(reportText)) return returnTo("quality_hold");
    const [brief, specs] = await Promise.all([
      database.from("paid_order_research_inputs").select("approved_scope,product_name,product_description,annual_volume,delivery_location,supplier_search,supplier_list").eq("order_id", orderId).maybeSingle(),
      database.from("paid_report_specs").select("materials,order_quantities").eq("order_id", orderId).maybeSingle(),
    ]);
    if (brief.error || specs.error || !brief.data || !specs.data) return returnTo("failed");
    const pref = preferences(brief.data);
    if (!pref || (pref.entries.length && form.get("preferencesReviewed") !== "on")) return returnTo("preference_hold");
    const prepared = prepareEnhanced(reportText, orderId, {...brief.data, ...specs.data}, reviewer.id);
    if (!prepared) return returnTo("packet_hold");
    let pdf;
    try { pdf = await discoveryPdf(prepared.input, prepared.report); }
    catch { return returnTo("layout_hold"); }
    const {data: revision,error} = await database.rpc("stage_manual_pdf", {
      target: orderId, actor: reviewer.id, payload: Buffer.from(pdf).toString("base64"),
    });
    if(error || !revision) return returnTo("failed");
    redirect("/portal/staff/preview/"+orderId+"/"+revision);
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
