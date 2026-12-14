import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { findStandaloneProduct, release, termsVersion, sourceTag, site } from "./catalog";

export const orderDays = 30;
export const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
export const storeMarker = "kk-digital-store";
export function sessionPattern(live: boolean) {
  return live ? /^cs_live_[A-Za-z0-9]{16,180}$/ : /^cs_test_[A-Za-z0-9]{16,180}$/;
}

function normalizedOrigin(value?: string) {
  return value?.trim().replace(/\/$/, "");
}

function productionSettings(report = false) {
  const reject = (setting: string) => {
    if (report) console.warn("Digital store configuration blocked by", setting);
    return null;
  };
  const { VERCEL, KK_STORE_ORIGIN, KK_STORE_STRIPE_LIVE_KEY: stripeKey,
    KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET: webhookSecret, KK_STORE_LINK_SECRET: linkSecret,
    KK_STORE_SUPABASE_SECRET: storeSecret,
    KK_STORE_EMAIL_FROM: from, KK_STORE_RESEND_API_KEY: resendKey = process.env.RESEND_API_KEY } = process.env;
  const databaseUrl = normalizedOrigin(process.env.KK_STORE_SUPABASE_URL);
  const databaseSecret = storeSecret ?? (databaseUrl === normalizedOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL)
    ? process.env.KK_PROCUREMENT_SUPABASE_SECRET_KEY : undefined);
  if (VERCEL !== "1") return reject("VERCEL");
  if (normalizedOrigin(KK_STORE_ORIGIN) !== site) return reject("KK_STORE_ORIGIN");
  if (process.env.KK_STORE_PRIVATE_PREVIEW === "true" || process.env.KK_STORE_TEST_BUYER ||
      process.env.KK_STORE_STRIPE_TEST_KEY) return reject("sandbox settings");
  if (!stripeKey?.startsWith("rk_live_") || stripeKey === process.env.KK_STRIPE_LIVE_SECRET_KEY)
    return reject("KK_STORE_STRIPE_LIVE_KEY");
  if (!webhookSecret?.startsWith("whsec_") || webhookSecret === process.env.KK_STRIPE_LIVE_WEBHOOK_SECRET)
    return reject("KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET");
  if (databaseUrl !== "https://wugnlrrdohzuvcacrmhf.supabase.co") return reject("KK_STORE_SUPABASE_URL");
  if (!databaseSecret?.startsWith("sb_secret_")) return reject("Supabase server key or project mismatch");
  if (!linkSecret || linkSecret.length < 32) return reject("KK_STORE_LINK_SECRET");
  if (!from) return reject("KK_STORE_EMAIL_FROM");
  if (!resendKey?.startsWith("re_")) return reject("Resend key");
  return { live: true, testBuyer: undefined, origin: site, stripeKey, webhookSecret, databaseUrl,
    databaseSecret, linkSecret, from, resendKey };
}

// Check once at module load during route collection and server startup. Never log values.
if (process.env.VERCEL_ENV === "production") productionSettings(true);

function settings() {
  if (process.env.VERCEL_ENV === "production") return productionSettings();
  if (process.env.VERCEL) return null;
  const { KK_STORE_ENABLED, KK_STORE_STRIPE_TEST_KEY: stripeKey, KK_STORE_STRIPE_WEBHOOK_SECRET: webhookSecret,
    KK_STORE_SUPABASE_URL: databaseUrl, KK_STORE_SUPABASE_SECRET: databaseSecret,
    KK_STORE_LINK_SECRET: linkSecret, KK_STORE_ORIGIN, KK_STORE_EMAIL_FROM: from, RESEND_API_KEY: resendKey } = process.env;
  const origin = URL.parse(KK_STORE_ORIGIN ?? "");
  const local = origin && ["localhost", "127.0.0.1"].includes(origin.hostname);
  const preview = origin && origin.protocol === "https:" && !origin.port &&
    /^[a-f0-9]{32}--3000--preview\.chatgpt\.site$/.test(origin.hostname) &&
    process.env.KK_STORE_PRIVATE_PREVIEW === "true" && !process.env.VERCEL;
  const testBuyer = process.env.KK_STORE_TEST_BUYER?.trim().toLowerCase();
  if (!local && !(preview && testBuyer && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(testBuyer))) return null;
  if (KK_STORE_ENABLED !== "true" || !stripeKey || !/^(sk|rk)_test_/.test(stripeKey) || !webhookSecret?.startsWith("whsec_") ||
    !databaseUrl?.startsWith("https://") || !databaseSecret || !linkSecret || linkSecret.length < 32 ||
    !from || !resendKey || !origin || origin.username || origin.password ||
    !["https:", "http:"].includes(origin.protocol)) return null;
  return { live: false, testBuyer, origin: origin.origin, stripeKey, webhookSecret, databaseUrl, databaseSecret, linkSecret, from, resendKey };
}

export function checkoutEnabled() {
  const config = settings();
  return !!config && (!config.live || process.env.KK_STORE_LIVE_CHECKOUT_ENABLED === "true");
}

export function storeConfig() {
  const config = settings();
  if (!config) return null;
  return {
    ...config,
    purchaseTable: config.live ? "digital_product_live_orders" : "digital_product_orders",
    orderStatusView: config.live ? "digital_product_live_order_status" : "digital_product_order_status",
    revocationsTable: config.live ? "digital_product_live_revocations" : "digital_product_revocations",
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

export function verifiedOrder(session: Stripe.Checkout.Session, live = false) {
  const product = findStandaloneProduct(session.metadata?.product);
  const email = session.customer_details?.email;
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const expected = Number(session.metadata?.amount);
  if (session.metadata?.store !== storeMarker || !product || !email || !intent || session.livemode !== live ||
      !sessionPattern(live).test(session.id) || session.mode !== "payment" || session.status !== "complete" ||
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
  const { data, error } = await config.database.from(config.orderStatusView)
    .select("product_slug,paid_at,checkout_hash,revoked_at").eq("session_id", sessionId).maybeSingle();
  if (error) throw new Error("Order lookup failed");
  return data;
}

export function isExpired(paidAt: string) {
  return !Number.isFinite(Date.parse(paidAt)) || Date.now() >= Date.parse(paidAt) + orderDays * 86_400_000;
}
