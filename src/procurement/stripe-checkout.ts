import "server-only";

import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { portalConfig } from "./portal-config";
import type { requirePortalUser } from "./portal-session";

export function testCheckoutConfig() {
  const portal = portalConfig();
  const stripeKey = process.env.KK_STRIPE_TEST_SECRET_KEY;
  const webhookSecret = process.env.KK_STRIPE_TEST_WEBHOOK_SECRET;
  const databaseKey = process.env.KK_PROCUREMENT_SUPABASE_SECRET_KEY;
  const origin = URL.parse(process.env.KK_PROCUREMENT_CHECKOUT_ORIGIN ?? "");
  if (process.env.KK_PROCUREMENT_TEST_CHECKOUT_ENABLED !== "true" ||
      !portal || !stripeKey?.startsWith("sk_test_") ||
      !webhookSecret?.startsWith("whsec_") || !databaseKey || databaseKey === portal.key ||
      !origin || origin.username || origin.password ||
      (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)))) return null;

  return {
    origin: origin.origin,
    stripe: new Stripe(stripeKey, { timeout: 12_000, maxNetworkRetries: 1 }),
    webhookSecret,
    database: createClient(portal.url, databaseKey, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}

export async function findReportOrder(
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"],
  organizationId: string,
  draftId: string,
) {
  const { data: project, error: projectError } = await client.from("procurement_projects").select("id")
    .eq("organization_id", organizationId).eq("request_id", draftId).maybeSingle();
  if (!project || projectError) return { data: null, error: projectError };

  return client.from("procurement_report_orders")
    .select("id,project_id,approved_scope,approved_at,amount_cents,currency,paid_at,stripe_session_id")
    .eq("organization_id", organizationId).eq("project_id", project.id).maybeSingle();
}
