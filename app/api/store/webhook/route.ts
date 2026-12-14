import type Stripe from "stripe";
import { Resend } from "resend";
import { findProduct, googleSheetsHeading, googleSheetsNote, support } from "@/src/store/catalog";
import { accessToken, orderDays, sessionPattern, storeConfig, storeMarker, verifiedOrder, type Store } from "@/src/store/server";

async function confirm(config: Store, sessionId: string) {
  const session = await config.stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent.latest_charge", "line_items"],
  });
  const order = verifiedOrder(session, config.live);
  if (!order) {
    if (config.live) throw new Error("Unexpected live order");
    return;
  }
  if (config.live && session.success_url !== `${config.origin}/products/order?session_id={CHECKOUT_SESSION_ID}`)
    throw new Error("Unexpected return URL");
  if (config.testBuyer && (order.buyer_email.toLowerCase() !== config.testBuyer ||
      session.success_url !== `${config.origin}/products/order?session_id={CHECKOUT_SESSION_ID}`)) return;
  const intent = session.payment_intent;
  const charge = typeof intent === "object" && intent ? intent.latest_charge : null;
  if (typeof charge !== "object" || !charge) throw new Error("Payment charge unavailable");
  if (charge.refunded || charge.disputed) await revoke(config, order.payment_intent_id);
  const table = () => config.database.from(config.purchaseTable);
  const { error } = await table().upsert(order, { onConflict: "session_id", ignoreDuplicates: true });
  if (error) throw new Error("Order insert failed");
  const saved = await config.database.from(config.orderStatusView).select("confirmation_sent_at, revoked_at, paid_at").eq("session_id", sessionId).single();
  if (saved.error) throw new Error("Order lookup failed");
  if (saved.data.confirmation_sent_at || saved.data.revoked_at) return;
  const product = findProduct(order.product_slug)!;
  const link = new URL("/products/order", config.origin);
  link.searchParams.set("session_id", sessionId);
  // A fragment keeps the access token out of server logs and HTTP referrers.
  link.hash = accessToken(config, sessionId);
  const expires = new Date(Date.parse(saved.data.paid_at) + orderDays * 86_400_000).toISOString().slice(0, 16).replace("T", " ");
  const result = await new Resend(config.resendKey).emails.send({
    from: config.from, to: order.buyer_email, replyTo: support,
    subject: config.live ? `Your ${product.name} order` : `Your ${product.name} test order`,
    text: `Payment confirmed${config.live ? "" : " in Stripe test mode"} for ${product.name}.\n\nDownload the Excel ZIP by ${expires} (UTC): ${link.href}\n\n${googleSheetsHeading}\n${googleSheetsNote}\n\nOrder reference: ${sessionId}\nFor help, reply to this email or contact:\n${support}`,
  }, { idempotencyKey: `kk-store-confirmation/${sessionId}` });
  if (result.error) throw new Error("Confirmation delivery failed");
  const update = await table().update({ confirmation_sent_at: new Date().toISOString() }).eq("session_id", sessionId);
  if (update.error) throw new Error("Confirmation timestamp update failed");
}

async function revoke(config: Store, intentId: string) {
  const { error } = await config.database.from(config.revocationsTable).upsert({ payment_intent_id: intentId },
    { onConflict: "payment_intent_id", ignoreDuplicates: true });
  if (error) throw new Error("Order revocation failed");
}

export async function POST(request: Request) {
  const config = storeConfig();
  if (!config) return new Response("Disabled", { status: 503 });
  let event: Stripe.Event;
  try {
    event = config.stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", config.webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  if (event.livemode !== config.live) return new Response("Unexpected payment mode", { status: 400 });
  try {
    if (event.type === "checkout.session.completed" && event.data.object.metadata?.store === storeMarker) {
      if (!sessionPattern(config.live).test(event.data.object.id)) return new Response("Wrong session mode", { status: 400 });
      await confirm(config, event.data.object.id);
    }
    if (event.type === "charge.refunded" && event.data.object.refunded && event.data.object.metadata?.store === storeMarker && typeof event.data.object.payment_intent === "string") {
      await revoke(config, event.data.object.payment_intent);
    }
    if (event.type === "charge.dispute.created" && typeof event.data.object.payment_intent === "string") {
      const chargeId = typeof event.data.object.charge === "string" ? event.data.object.charge : event.data.object.charge.id;
      const charge = await config.stripe.charges.retrieve(chargeId);
      if (charge.metadata?.store === storeMarker) await revoke(config, event.data.object.payment_intent);
    }
    return new Response(null, { status: 204 });
  } catch {
    console.error("Digital product webhook could not complete", event.type, event.id);
    return new Response("Retry processing", { status: 503 });
  }
}
