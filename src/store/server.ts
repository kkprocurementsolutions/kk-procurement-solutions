import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { findStandaloneProduct, release, termsVersion, sourceTag } from "./catalog";

export const purchaseTable = "digital_product_orders";
export const orderStatusView = "digital_product_order_status";
export const revocationsTable = "digital_product_revocations";
export const orderDays = 30;
export const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
export const storeMarker = "kk-digital-store";
export const sessionPattern = /^cs_test_[A-Za-z0-9]{16,180}$/;

function settings() {
  const { KK_STORE_ENABLED, KK_STORE_STRIPE_TEST_KEY: stripeKey, KK_STORE_STRIPE_WEBHOOK_SECRET: webhookSecret,
    KK_STORE_SUPABASE_URL: databaseUrl, KK_STORE_SUPABASE_SECRET: databaseSecret,
    KK_STORE_LINK_SECRET: linkSecret, KK_STORE_ORIGIN, KK_STORE_EMAIL_FROM: from, RESEND_API_KEY: resendKey } = process.env;
  const origin = URL.parse(KK_STORE_ORIGIN ?? "");
  if (process.env.VERCEL_ENV === "production" || KK_STORE_ENABLED !== "true" || !stripeKey || !/^(sk|rk)_test_/.test(stripeKey) || !webhookSecret?.startsWith("whsec_") ||
    !databaseUrl?.startsWith("https://") || !databaseSecret || !linkSecret || linkSecret.length < 32 ||
    !from || !resendKey || !origin || origin.username || origin.password ||
    !["localhost", "127.0.0.1"].includes(origin.hostname) || !["https:", "http:"].includes(origin.protocol)) return null;
  return { origin: origin.origin, stripeKey, webhookSecret, databaseUrl, databaseSecret, linkSecret, from, resendKey };
}

export function checkoutEnabled() { return !!settings(); }

export function storeConfig() {
  const config = settings();
  if (!config) return null;
  return {
    ...config,
    stripe: new Stripe(config.stripeKey, { timeout: 12_000, maxNetworkRetries: 1 }),
    database: createClient(config.databaseUrl, config.databaseSecret, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    }),
  };
}

export type Store = NonNullable<ReturnType<typeof storeConfig>>;

export function checkoutCookie(sessionId: string) { return `kk_store_${sessionId.slice(-20)}`; }
export function hashSecret(secret: string) { return createHash("sha256").update(secret).digest("hex"); }

export function equalSecret(a: string, b: string) {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export function accessToken(config: Store, sessionId: string) {
  return createHmac("sha256", config.linkSecret).update(`store-order-v1:${sessionId}`).digest("hex");
}

export function verifiedOrder(session: Stripe.Checkout.Session) {
  const product = findStandaloneProduct(session.metadata?.product);
  const email = session.customer_details?.email;
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const expected = Number(session.metadata?.amount);
  if (session.metadata?.store !== storeMarker || !product || !email || !intent || session.livemode ||
      !sessionPattern.test(session.id) || session.mode !== "payment" || session.status !== "complete" ||
      session.payment_status !== "paid" || session.currency !== "usd" || !Number.isSafeInteger(expected) ||
      expected !== product.price || session.metadata.release !== release || session.metadata.terms !== termsVersion || (!session.line_items || session.line_items.has_more || session.line_items.data.length !== 1 ||
        session.line_items.data[0]?.quantity !== 1 || session.line_items.data[0]?.price?.unit_amount !== expected ||
        session.line_items.data[0]?.price?.currency !== "usd") || session.amount_subtotal !== expected || session.amount_total !== expected ||
      !/^[a-f0-9]{64}$/.test(session.metadata.checkout_hash ?? "")) return null;
  return {
    session_id: session.id, payment_intent_id: intent, product_slug: product.slug, amount_cents: expected,
    currency: "usd", buyer_email: email, source: session.metadata.source === sourceTag ? sourceTag : "store",
    license_version: session.metadata.terms, product_release: session.metadata.release,
    checkout_hash: session.metadata.checkout_hash,
  };
}

export async function getOrder(config: Store, sessionId: string) {
  const { data, error } = await config.database.from(orderStatusView)
    .select("product_slug,paid_at,checkout_hash,revoked_at").eq("session_id", sessionId).maybeSingle();
  if (error) throw new Error("Order lookup failed");
  return data;
}

export function isExpired(paidAt: string) {
  return !Number.isFinite(Date.parse(paidAt)) || Date.now() >= Date.parse(paidAt) + orderDays * 86_400_000;
}
