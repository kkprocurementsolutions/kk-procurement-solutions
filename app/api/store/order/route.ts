import { orderAccess } from "@/src/store/order-access";
import { privateHeaders, storeConfig } from "@/src/store/server";

export async function POST(request: Request) {
  const config = storeConfig();
  if (!config || request.headers.get("origin") !== config.origin) return Response.json({ state: "denied" }, { status: 403, headers: privateHeaders });
  const body = await request.json().catch(() => null);
  try {
    return Response.json(await orderAccess(config, body?.sessionId, body?.token), { headers: privateHeaders });
  } catch {
    return Response.json({ state: "unavailable" }, { status: 503, headers: privateHeaders });
  }
}
