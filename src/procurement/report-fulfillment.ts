import "server-only";

import type { requirePortalUser } from "./portal-session";

export function findReportFulfillment(
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"],
  orderId: string,
) {
  return client.from("procurement_report_orders")
    .select("approved_pdf_sha256, fulfillment_status, refund_status, manual_refund_status, manual_refund_cents, report_text, report_delivered_at")
    .eq("id", orderId)
    .not("paid_at", "is", null)
    .maybeSingle();
}
