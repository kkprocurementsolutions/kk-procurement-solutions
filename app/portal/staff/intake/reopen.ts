"use server";

import { redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import {
  canReplaceSession,
  liveSessionId,
} from "@/src/procurement/checkout-event";
import { checkoutExpired } from "@/src/procurement/report-pricing";
import { reportCheckoutConfig } from "@/src/procurement/stripe-checkout";

const queue = "/portal/staff/intake?tab=payment&renew=";

export async function reopenWindow(
  id: string,
  expected: string,
  form: FormData,
) {
  const staff = await requireFulfillmentStaff(true);
  const db = portalServerDatabase();
  if (!db || !isUuid(id) || form.get("reviewed") !== "yes")
    redirect(queue + "failed");
  const { data: order } = await db
    .from("procurement_report_orders")
    .select("id,project_id,checkout_until,stripe_session_id")
    .eq("id", id)
    .is("paid_at", null)
    .maybeSingle();
  if (
    !order ||
    order.checkout_until !== expected ||
    !checkoutExpired(Date.parse(expected))
  ) {
    redirect(queue + "failed");
  }
  const live = order.stripe_session_id
    ? liveSessionId.test(order.stripe_session_id)
    : process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true";
  const config = reportCheckoutConfig(live);
  if (!config) redirect(queue + "failed");
  if (order.stripe_session_id) {
    const session = await config.stripe.checkout.sessions
      .retrieve(order.stripe_session_id)
      .catch(() => null);
    if (!session || !canReplaceSession(session, order, live))
      redirect(queue + "check");
  }
  const { data, error } = await db.rpc("reopen_report_window", {
    target: id,
    expected,
    prior_session: order.stripe_session_id,
    actor: staff.id,
  });
  redirect(queue + (data && !error ? "done" : "failed"));
}
