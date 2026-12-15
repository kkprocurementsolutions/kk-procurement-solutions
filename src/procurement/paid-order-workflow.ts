import "server-only";

import type { portalServerDatabase } from "./portal-database";
import { runSourcingWorkflow, staffSupplierLeads, type SupplierLead } from "./sourcing-workflow";
import { directorEnabled, supplierLibraryEnabled } from "./portal-config";
import { findSupplierEvidence } from "./supplier-library";
import { searchSupplierWeb, supplierSearchConfigured } from "./supplier-web-search";

type Database = NonNullable<ReturnType<typeof portalServerDatabase>>;

export async function runPaidOrderWorkflow(database: Database, orderId: string, form: FormData) {
  const publicQuery = String(form.get("publicQuery") ?? "").trim();
  const sources = String(form.get("sources") ?? "");
  const staffLeads = staffSupplierLeads(sources);
  const libraryEnabled = supplierLibraryEnabled();
  const libraryQuery = libraryEnabled ? String(form.get("libraryQuery") ?? "").trim() : "";
  if (!staffLeads || publicQuery.length > 300 || libraryQuery.length > 120 ||
      (!publicQuery && !libraryQuery && !staffLeads.length)) return "workflow_input";
  if (libraryEnabled && publicQuery) return "workflow_input";
  if (publicQuery && (!supplierSearchConfigured() || form.get("publicApproved") !== "on")) return "workflow_input";

  const { data: order, error: orderError } = await database.from("procurement_report_orders")
    .select("fulfillment_status, research_workflow, stripe_session_id")
    .eq("id", orderId)
    .not("paid_at", "is", null)
    .is("refund_status", null)
    .or("manual_refund_status.is.null,manual_refund_status.eq.partial")
    .in("fulfillment_status", ["queued", "in_progress"])
    .maybeSingle();
  if (orderError) return "failed";
  if (!order) return "changed";

  if (directorEnabled() && order.stripe_session_id?.startsWith("cs_test_")) {
    const { data, error } = await database.from("procurement_report_orders")
      .select("director_plan").eq("id", orderId).maybeSingle();
    if (error || !data || (!data.director_plan?.approval && (data.director_plan || !order.research_workflow))) return "changed";
  }

  const { data: input, error: inputError } = await database.from("paid_order_research_inputs")
    .select("approved_scope, product_name, product_description, annual_volume, delivery_location")
    .eq("order_id", orderId)
    .maybeSingle();
  if (inputError) return "failed";
  if (!input) return "changed";

  const priorSearch: SupplierLead[] = libraryEnabled ? [] : order.research_workflow?.research?.filter(
    (lead: SupplierLead) => lead.origin === "search",
  ) ?? [];
  const searchQuery = libraryEnabled ? "" : publicQuery || order.research_workflow?.director?.publicQuery || "";
  const savedLeads: SupplierLead[] = [];
  if (libraryQuery) {
    const { data, error } = await findSupplierEvidence(database, libraryQuery, 0, 8);
    if (error) return "library_failed";
    for (const row of data ?? []) savedLeads.push({
      name: row.supplier_name,
      url: row.source_url,
      observation: row.observation,
      origin: "staff",
      libraryReviewedOn: row.reviewed_on,
    });
  }
  const date = new Date().toISOString().slice(0, 10);
  const result = await runSourcingWorkflow({
    productName: input.product_name ?? "",
    productDescription: input.product_description ?? "",
    annualVolume: input.annual_volume ?? "",
    deliveryLocation: input.delivery_location ?? "",
  }, input.approved_scope, searchQuery, async () => [
    ...staffLeads,
    ...savedLeads,
    ...(publicQuery ? await searchSupplierWeb(publicQuery) : priorSearch),
  ], date, libraryQuery).catch(() => null);

  if (!result) return "search_failed";
  if (result.status === "needs_clarification") return "clarify";

  const write = database.from("procurement_report_orders")
    .update({ fulfillment_status: "in_progress", research_workflow: result.workflow, research_draft: result.draft })
    .eq("id", orderId)
    .eq("fulfillment_status", order.fulfillment_status)
    .not("paid_at", "is", null)
    .is("refund_status", null)
    .or("manual_refund_status.is.null,manual_refund_status.eq.partial");

  const sameRun = order.research_workflow
    ? write.eq("research_workflow->>runId", order.research_workflow.runId)
    : write.is("research_workflow", null);
  const { data, error } = await sameRun.select("id").maybeSingle();

  return error ? "failed" : data ? "workflow_ready" : "changed";
}
