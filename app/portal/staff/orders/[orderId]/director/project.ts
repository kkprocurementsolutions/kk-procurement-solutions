import "server-only";
import { notFound } from "next/navigation";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { directorEnabled } from "@/src/procurement/portal-config";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import type { Brief, Plan } from "@/src/procurement/director";
import type { SourcingWorkflowRecord } from "@/src/procurement/sourcing-workflow";

export async function project(id: string, write = false) {
  const actor = await requireFulfillmentStaff(write);
  if (!directorEnabled() || !isUuid(id)) notFound();
  const db = portalServerDatabase();
  if (!db) notFound();
  const { data: order, error } = await db
    .from("procurement_report_orders")
    .select(
      "director_plan, approved_scope, research_workflow, fulfillment_status, paid_at, stripe_session_id, refund_status, manual_refund_status",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Check the Director sandbox migration.");
  if (
    !order?.paid_at ||
    !order.stripe_session_id?.startsWith("cs_test_") ||
    order.refund_status ||
    order.manual_refund_status ||
    (write && order.fulfillment_status === "delivered")
  )
    notFound();
  const { data } = await db
    .from("director_sandbox_inputs")
    .select("brief")
    .eq("order_id", id)
    .maybeSingle();
  if (!data?.brief) notFound();
  return {
    db,
    actor,
    order,
    brief: data.brief as Brief,
    plan: order.director_plan as Plan | null,
    workflow: order.research_workflow as SourcingWorkflowRecord | null,
  };
}
