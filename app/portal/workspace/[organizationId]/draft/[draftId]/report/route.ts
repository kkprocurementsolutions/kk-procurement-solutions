import { isUuid } from "@/src/procurement/intake";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { findReportFulfillment } from "@/src/procurement/report-fulfillment";
import { renderReportPdf } from "@/src/procurement/report-pdf";
import { findReportOrder } from "@/src/procurement/stripe-checkout";

export async function GET(
  _request: Request,
  context: RouteContext<"/portal/workspace/[organizationId]/draft/[draftId]/report">,
) {
  const { organizationId, draftId } = await context.params;
  if (!isUuid(organizationId) || !isUuid(draftId)) return new Response(null, { status: 404 });

  const { client } = await requirePortalUser(true);
  const { data: order } = await findReportOrder(client, organizationId, draftId);
  if (!order?.paid_at) return new Response(null, { status: 404 });

  const { data: report } = await findReportFulfillment(client, order.id);
  if (report?.manual_refund_status === "succeeded" || report?.manual_refund_status === "pending" ||
      report?.fulfillment_status !== "delivered" || !report.report_text || !report.report_delivered_at) {
    return new Response(null, { status: 404 });
  }

  const { data: request } = await client.from("procurement_requests").select("details")
    .eq("organization_id", organizationId).eq("id", draftId).maybeSingle();
  const product = request?.details?.product_name;
  const pdf = await renderReportPdf(report.report_text, report.report_delivered_at, typeof product === "string" ? product : undefined);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="supplier-discovery-report.pdf"',
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
