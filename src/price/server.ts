import "server-only";
import Stripe from "stripe";
import { notFound } from "next/navigation";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { sandboxOrigin } from "./model";
export function database() {
  if (!sandboxOrigin(process.env)) notFound();
  const db = portalServerDatabase();
  if (!db) notFound();
  return db;
}
export async function owner(write = false) {
  const db = database();
  const { client, user } = await requirePortalUser(write);
  const { data, error } = await client
    .from("organizations")
    .select("id,name")
    .eq("owner_id", user.id);
  if (error) throw Error("Workspace unavailable");
  return { db, user, orgs: data };
}
export function gateway(forCheckout = false) {
  const key = process.env.KK_PRICE_STRIPE_TEST_KEY;
  if (
    !sandboxOrigin(process.env) ||
    !/^([sr]k)_test_/.test(key || "") ||
    (!(forCheckout && process.env.VERCEL_ENV === "preview") &&
      !process.env.KK_PRICE_STRIPE_TEST_WEBHOOK_SECRET?.startsWith("whsec_"))
  )
    return null;
  return new Stripe(key!, { timeout: 10000, maxNetworkRetries: 1 });
}
