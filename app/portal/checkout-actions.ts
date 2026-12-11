"use server";

import { redirect } from "next/navigation";
import { liveCheckoutProduct, liveSessionId, testCheckoutProduct, testSessionId } from "@/src/procurement/checkout-event";
import { isUuid } from "@/src/procurement/intake";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { reportCurrency, reportPriceCents } from "@/src/procurement/report-pricing";
import { findReportOrder, reportCheckoutConfig } from "@/src/procurement/stripe-checkout";

const checkoutWindowMs = 20 * 60 * 60 * 1000;

export async function startReportCheckout(organizationId: string, draftId: string) {
  if (!isUuid(organizationId) || !isUuid(draftId)) {
    return { error: "Checkout is unavailable." };
  }

  const { client } = await requirePortalUser(true);
  const { data: order, error } = await findReportOrder(client, organizationId, draftId);
  if (error || !order || order.amount_cents !== reportPriceCents || order.currency !== reportCurrency) {
    return { error: "This request is awaiting scope approval." };
  }

  const returnPath = `/portal/workspace/${organizationId}/draft/${draftId}/review`;
  if (order.paid_at) redirect(returnPath);

  const live = order.stripe_session_id ? liveSessionId.test(order.stripe_session_id)
    : process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true";
  const config = reportCheckoutConfig(live);
  if (!config) return { error: "Checkout is unavailable." };
  const product = live ? liveCheckoutProduct : testCheckoutProduct;

  const deadline = Date.parse(order.approved_at) + checkoutWindowMs;
  if (!order.stripe_session_id && (!Number.isFinite(deadline) || Date.now() >= deadline)) {
    return { error: "The checkout window expired. Contact the project reviewer to continue." };
  }

  let paymentUrl: string;
  try {
    const session = order.stripe_session_id
      ? await config.stripe.checkout.sessions.retrieve(order.stripe_session_id)
      : await config.stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        client_reference_id: order.id,
        metadata: { product, order_id: order.id, project_id: order.project_id },
        line_items: [{
          quantity: 1,
          price_data: {
            currency: reportCurrency,
            unit_amount: reportPriceCents,
            product_data: { name: live ? "Supplier Discovery Report" : "Supplier Discovery Report (test)" },
          },
        }],
        success_url: `${config.origin}${returnPath}?checkout=returned`,
        cancel_url: `${config.origin}${returnPath}`,
      }, { idempotencyKey: `kk-sourcing-${live ? "live" : "test"}-${order.id}` });

    const stripeUrl = session.url ? URL.parse(session.url) : null;
    if (session.livemode !== live || !(live ? liveSessionId : testSessionId).test(session.id) ||
        session.client_reference_id !== order.id || session.metadata?.project_id !== order.project_id ||
        session.metadata?.product !== product || !stripeUrl ||
        stripeUrl.origin !== "https://checkout.stripe.com" || session.status !== "open") {
      return { error: "This checkout is closed. Refresh for the latest payment status." };
    }

    if (!order.stripe_session_id) {
      const { data: bound, error: bindingError } = await config.database.from("procurement_report_orders")
        .update({ stripe_session_id: session.id })
        .eq("id", order.id)
        .eq("project_id", order.project_id)
        .or(`stripe_session_id.is.null,stripe_session_id.eq.${session.id}`)
        .is("paid_at", null)
        .select("id")
        .maybeSingle();
      if (bindingError || !bound) return { error: "Could not save this checkout session. Try again." };
    }

    paymentUrl = stripeUrl.href;
  } catch {
    return { error: "Stripe checkout is temporarily unavailable. Try again." };
  }

  redirect(paymentUrl);
}
