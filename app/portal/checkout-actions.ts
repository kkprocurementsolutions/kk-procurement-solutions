"use server";

import { reportBrief } from "@/src/procurement/report-brief";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { canReplaceSession, liveCheckoutProduct, liveSessionId, testCheckoutProduct, testSessionId } from "@/src/procurement/checkout-event";
import { isUuid } from "@/src/procurement/intake";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { checkoutExpired, reportCurrency, reportPriceCents } from "@/src/procurement/report-pricing";
import { findReportOrder, reportCheckoutConfig } from "@/src/procurement/stripe-checkout";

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

  const deadline = Date.parse(order.checkout_until);
  if (checkoutExpired(deadline)) {
    return { error: "The checkout window expired. Contact the project reviewer to continue." };
  }

  if (process.env.KK_MANUAL_PDF_ENABLED === "true") {
    const current = await config.database.from("staff_intake_queue").select("details,approved_scope")
      .eq("order_id", order.id).eq("organization_id", organizationId).eq("request_id", draftId).maybeSingle();
    if (current.error || !current.data?.details || !reportBrief(current.data.details, current.data.approved_scope ?? "").brief)
      return { error: "KK needs to review the report requirements before checkout. Please contact the project reviewer." };
  }

  let paymentUrl: string;
  try {
    const prior = order.stripe_session_id
      ? await config.stripe.checkout.sessions.retrieve(order.stripe_session_id)
      : null;
    const replace = !prior || canReplaceSession(prior, order, live);
    const attempt = createHash("sha256").update(JSON.stringify([
      order.id, live, order.checkout_until, order.stripe_session_id,
    ])).digest("hex");
    const session = !replace && prior ? prior : await config.stripe.checkout.sessions.create({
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
      }, { idempotencyKey: `kk-sourcing-${attempt}` });

    const stripeUrl = session.url ? URL.parse(session.url) : null;
    if (session.livemode !== live || !(live ? liveSessionId : testSessionId).test(session.id) ||
        (!replace && session.id !== order.stripe_session_id) || session.payment_status !== "unpaid" ||
        session.amount_total !== reportPriceCents || session.currency !== reportCurrency ||
        session.client_reference_id !== order.id || session.metadata?.order_id !== order.id ||
        session.metadata?.project_id !== order.project_id ||
        session.metadata?.product !== product || !stripeUrl ||
        stripeUrl.origin !== "https://checkout.stripe.com" || session.status !== "open") {
      return { error: "This checkout is closed. Refresh for the latest payment status." };
    }

    if (checkoutExpired(deadline)) return { error: "Checkout expired. Contact KK to review your scope." };
    if (replace) {
      const { data: bound, error: bindingError } = await config.database.from("procurement_report_orders")
        .update({ stripe_session_id: session.id })
        .eq("id", order.id)
        .eq("project_id", order.project_id)
        .eq("checkout_until", order.checkout_until)
        .or(`stripe_session_id.${prior ? "eq." + prior.id : "is.null"},stripe_session_id.eq.${session.id}`)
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
