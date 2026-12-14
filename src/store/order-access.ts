import "server-only";

import { cookies } from "next/headers";
import { accessToken, checkoutCookie, equalSecret, getOrder, hashSecret, isExpired, sessionPattern, type Store } from "./server";

export async function orderAccess(config: Store, sessionId: unknown, providedToken: unknown) {
  if (typeof sessionId !== "string" || !sessionPattern(config.live).test(sessionId)) return { state: "denied" } as const;
  const hasToken = typeof providedToken === "string" && equalSecret(providedToken, accessToken(config, sessionId));
  const proof = (await cookies()).get(checkoutCookie(sessionId))?.value;
  if (!hasToken && !proof) return { state: "denied" } as const;

  const order = await getOrder(config, sessionId);
  if (!order) return { state: "pending" } as const;
  if (!hasToken && !(proof && equalSecret(hashSecret(proof), order.checkout_hash))) return { state: "denied" } as const;
  if (order.revoked_at || isExpired(order.paid_at)) return { state: "expired" } as const;
  return { state: "ready", slug: String(order.product_slug) } as const;
}
