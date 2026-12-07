import type Stripe from "stripe";
import { paidTestSession } from "@/src/procurement/checkout-event";
import { reportCurrency, reportPriceCents } from "@/src/procurement/report-pricing";
import { testCheckoutConfig } from "@/src/procurement/stripe-checkout";

export async function POST(request: Request) {
  const config = testCheckoutConfig();
  if (!config) return new Response(null, { status: 404 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });
  let event: Stripe.Event;
  try {
    event = config.stripe.webhooks.constructEvent(await request.text(), signature, config.webhookSecret);
  } catch {
    return new Response(null, { status: 400 });
  }

  const payment = paidTestSession(event);
  if (!payment) return new Response(null, { status: 204 });

  const { error } = await config.database.from("procurement_report_orders")
    .update({ paid_at: new Date().toISOString(), stripe_event_id: payment.event })
    .eq("id", payment.order)
    .eq("project_id", payment.project)
    .eq("stripe_session_id", payment.session)
    .eq("amount_cents", reportPriceCents)
    .eq("currency", reportCurrency)
    .is("paid_at", null);

  if (error) {
    console.error("Sourcing test checkout status write failed", error.code);
    return new Response(null, { status: 503 });
  }

  return new Response(null, { status: 204 });
}
