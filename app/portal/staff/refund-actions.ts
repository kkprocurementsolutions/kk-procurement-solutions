"use server";

import { redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { refundNoMatchOrder } from "@/src/procurement/sandbox-refund";
import { testCheckoutConfig } from "@/src/procurement/stripe-checkout";

export async function reviewSandboxRefund(orderId: string, page: number, form: FormData) {
  const reviewer = await requireFulfillmentStaff(true);
  const config = testCheckoutConfig();
  if (!config || !isUuid(orderId)) redirect("/portal/staff?result=failed");
  const approval = form.get("confirmed") === "on"
    ? { runId: String(form.get("runId") ?? ""), reason: String(form.get("reason") ?? "").trim() }
    : null;
  const result = await refundNoMatchOrder(config.database, config.stripe, orderId, reviewer.id, approval);
  redirect(`/portal/staff?page=${page}&result=${result}#order-${orderId}`);
}
