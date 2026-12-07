"use server";

import { redirect } from "next/navigation";
import { testCheckoutProduct, testSessionId } from "@/src/procurement/checkout-event";
import { isUuid } from "@/src/procurement/intake";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { reportCurrency, reportPriceCents } from "@/src/procurement/report-pricing";
import { findReportOrder, testCheckoutConfig } from "@/src/procurement/stripe-checkout";

const checkoutWindowMs = 20 * 60 * 60 * 1000;

export async function startTestCheckout(organizationId: string, draftId: string) {
  const config = testCheckoutConfig();
  if (!config || !isUuid(organizationId) || !isUuid(draftId)) {
    return { error: "Test checkout is unavailable." };
  }

  const { client } = await requirePortalUser(true);
  const { data: order, error } = await findReportOrder(client, organizationId, draftId);
  if (error || !order || order.amount_cents !== reportPriceCents || order.currency !== reportCurrency) {
    return { error: "This request is awaiting scope approval." };
  }

  const returnPath = `/portal/workspace/${organizationId}/draft/${draftId}/review`;
  if (order.paid_at) redirect(returnPath);

  const deadline = Date.parse(order.approved_at) + checkoutWindowMs;
  if (!order.stripe_session_id && (!Number.isFinite(deadline) || Date.now() >= deadline)) {
    return { error: "The test checkout window expired. Contact the project reviewer to continue." };
  }

  let paymentUrl: string;
  try {
    const session = order.stripe_session_id
      ? await config.stripe.checkout.sessions.retrieve(order.stripe_session_id)
      : await config.stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        client_reference_id: order.id,
        metadata: { product: testCheckoutProduct, order_id: order.id, project_id: order.project_id },
        line_items: [{
          quantity: 1,
          price_data: {
            currency: reportCurrency,
            unit_amount: reportPriceCents,
            product_data: { name: "Supplier Discovery Report (test)" },
          },
        }],
        success_url: `${config.origin}${returnPath}?checkout=returned`,
        cancel_url: `${config.origin}${returnPath}`,
      }, { idempotencyKey: `kk-sourcing-test-${order.id}` });

    const stripeUrl = session.url ? URL.parse(session.url) : null;
    if (session.livemode !== false || !testSessionId.test(session.id) ||
        session.client_reference_id !== order.id || session.metadata?.project_id !== order.project_id ||
        session.metadata?.product !== testCheckoutProduct || !stripeUrl ||
        stripeUrl.origin !== "https://checkout.stripe.com" || session.status !== "open") {
      return { error: "This test checkout is closed. Refresh for the latest payment status." };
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
    return { error: "Stripe test checkout is temporarily unavailable. Try again." };
  }

  redirect(paymentUrl);
}
