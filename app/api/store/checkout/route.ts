import { randomBytes } from "node:crypto";
import { access } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { findStandaloneProduct, release, sourceTag, termsVersion } from "@/src/store/catalog";
import { checkoutCookie, hashSecret, privateHeaders, storeConfig, storeMarker } from "@/src/store/server";

export async function POST(request: Request) {
  const config = storeConfig();
  if (!config || request.headers.get("origin") !== config.origin) {
    return NextResponse.json({ error: "Checkout unavailable" }, { status: 403, headers: privateHeaders });
  }
  const body = await request.json().catch(() => null);
  const product = findStandaloneProduct(body?.slug);
  if (!product || body?.termsVersion !== termsVersion) {
    return NextResponse.json({ error: "Invalid item or terms" }, { status: 400, headers: privateHeaders });
  }

  try {
    await access(path.join(process.cwd(), "private", "products", `${product.slug}.zip`));
    const proof = randomBytes(32).toString("hex");
    const session = await config.stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [{ price_data: { currency: "usd", unit_amount: product.price, product_data: { name: product.name } }, quantity: 1 }],
      success_url: `${config.origin}/products/order?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.origin}/products/${product.slug}`,
      metadata: { store: storeMarker, product: product.slug, terms: termsVersion, release, amount: String(product.price),
        source: body.source === sourceTag ? sourceTag : "store", checkout_hash: hashSecret(proof) },
      payment_intent_data: { metadata: { store: storeMarker, product: product.slug } },
    });
    if (!session.url) throw new Error("Missing checkout URL");
    const response = NextResponse.json({ url: session.url }, { headers: privateHeaders });
    response.cookies.set(checkoutCookie(session.id), proof, {
      httpOnly: true, secure: config.origin.startsWith("https:"), sameSite: "lax", maxAge: 86_400,
      path: "/api/store",
    });
    return response;
  } catch {
    console.error("Digital product Checkout creation failed");
    return NextResponse.json({ error: "Checkout unavailable" }, { status: 503, headers: privateHeaders });
  }
}
