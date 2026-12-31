export const priceCents = 14900;
export const marker = "kk_price_review_test_v1";
export const labels = {
  part: "Product or part",
  price: "Current unit price (USD)",
  units: "Annual units",
  increase: "Requested increase (%)",
  date: "Effective date (YYYY-MM-DD)",
  reason: "Supplier rationale and questions for KK",
};
export type Fields = Record<keyof typeof labels, string>;
export const blank: Fields = {
  part: "",
  price: "",
  units: "",
  increase: "",
  date: "",
  reason: "",
};
export function extract(text: string) {
  const s = text.slice(0, 60000).replace(/\r/g, "");
  function one(...patterns: RegExp[]) {
    const matches = new Set(
      patterns
        .flatMap((pattern) => [...s.matchAll(pattern)])
        .map((m) => m[1].trim()),
    );
    return matches.size === 1 ? [...matches][0] : "";
  }
  const rate = one(
    /(?:price\s+)?(?:increase|adjustment|increasing)(?:\s+(?:of|by|is))?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*%/gi,
    /(\d+(?:\.\d+)?)\s*%[ \t]+(?:price[ \t]+)?increase\b/gi,
  );
  return {
    ...blank,
    part: one(/(?:^|\n)\s*(?:product|item|part|sku)\s*:\s*([^\n]{1,100})/gi),
    price: one(
      /(?:current|existing|previous|old)\s+(?:unit\s+)?price\s*[:=]?\s*(?:USD\s*)?\$\s*([\d,]+(?:\.\d+)?)\b/gi,
    ).replaceAll(",", ""),
    units: one(
      /annual\s+(?:volume|units|quantity|usage)\s*[:=]?\s*([\d,]+)\b(?!\.\d)/gi,
    ).replaceAll(",", ""),
    increase: rate,
    date: one(/effective(?: date)?\s*[:=]?\s*(\d{4}-\d\d-\d\d)/gi),
  };
}
export function parseBrief(form: FormData) {
  const b = { ...blank };
  for (const key of Object.keys(b) as (keyof Fields)[])
    b[key] = String(form.get(key) ?? "").trim();
  if (
    form.get("confirmed") !== "on" ||
    !b.part ||
    b.part.length > 120 ||
    !b.reason ||
    b.reason.length > 2000 ||
    /[\0]/.test(b.part + b.reason) ||
    !/^\d{1,8}(\.\d{1,6})?$/.test(b.price) ||
    !/^\d{1,10}$/.test(b.units) ||
    !/^\d{1,4}(\.\d{1,4})?$/.test(b.increase) ||
    ![b.price, b.units, b.increase].every((v) => Number(v) > 0) ||
    Number(b.increase) > 1000 ||
    Number(b.price) * Number(b.units) > 1e12
  )
    return null;
  if (
    b.date &&
    (!/^\d{4}-\d\d-\d\d$/.test(b.date) ||
      !Number.isFinite(Date.parse(b.date)) ||
      new Date(b.date).toISOString().slice(0, 10) !== b.date)
  )
    return null;
  return b;
}
export function sandboxOrigin(env: Record<string, string | undefined>) {
  if (
    env.KK_PRICE_SANDBOX !== "true" ||
    env.VERCEL_ENV === "production" ||
    (env.NODE_ENV === "production" && !env.VERCEL_ENV)
  )
    return null;
  const url = env.NEXT_PUBLIC_SUPABASE_URL,
    origin = env.KK_PRICE_TEST_ORIGIN ?? (env.VERCEL_ENV === "preview" && env.VERCEL_URL ? `https://${env.VERCEL_URL}` : undefined);
  if (!origin || !url) return null;
  if (
    !env.VERCEL_ENV &&
    !env.VERCEL &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url) &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  )
    return origin;
  if (
    env.VERCEL_ENV === "preview" &&
    url === "https://wkwgaboghnoguwxjihxo.supabase.co" &&
    origin === "https://" + env.VERCEL_URL &&
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)
  )
    return origin;
  return null;
}
import type Stripe from "stripe";
export function checkoutParams(
  id: string,
  origin: string,
): Stripe.Checkout.SessionCreateParams {
  const path = origin + "/portal/price-increase";
  return {
    mode: "payment",
    payment_method_types: ["card"],
    client_reference_id: id,
    metadata: { product: marker, request: id },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: priceCents,
          product_data: { name: "Supplier Price Increase Analyzer · Sandbox" },
        },
      },
    ],
    success_url: path + "?result=returned",
    cancel_url: path + "?result=canceled",
  };
}
export function verified(s: Stripe.Checkout.Session, id: string) {
  return (
    s.livemode === false &&
    /^cs_test_[a-zA-Z0-9_]+$/.test(s.id) &&
    s.metadata?.product === marker &&
    s.metadata.request === id &&
    s.client_reference_id === id &&
    s.mode === "payment" &&
    s.amount_total === priceCents &&
    s.currency === "usd"
  );
}
