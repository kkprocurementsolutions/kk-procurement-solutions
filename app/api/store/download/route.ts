import { readFile } from "node:fs/promises";
import path from "node:path";
import { findProduct } from "@/src/store/catalog";
import { orderAccess } from "@/src/store/order-access";
import { privateHeaders, storeConfig } from "@/src/store/server";

export async function POST(request: Request) {
  const config = storeConfig();
  if (!config || request.headers.get("origin") !== config.origin) return new Response("Access denied", { status: 403, headers: privateHeaders });
  const body = await request.formData().catch(() => null);
  try {
    const result = await orderAccess(config, body?.get("sessionId"), body?.get("token"));
    const product = result.state === "ready" ? findProduct(result.slug) : null;
    if (!product) return new Response("Download unavailable", { status: 404, headers: privateHeaders });
    const name = `${product.slug}.zip`;
    const file = await readFile(path.join(process.cwd(), "private", "products", name));
    return new Response(new Uint8Array(file), {
      headers: { ...privateHeaders, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}"`, "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Download unavailable", { status: 503, headers: privateHeaders });
  }
}
