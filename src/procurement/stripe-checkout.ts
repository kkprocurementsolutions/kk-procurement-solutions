import "server-only";

import { hostedSandbox } from "./intake-email";
import Stripe from "stripe";
import { portalServerDatabase } from "./portal-database";
import type { requirePortalUser } from "./portal-session";

export function testCheckoutConfig() {
  return reportCheckoutConfig(false);
}

export function reportCheckoutConfig(live: boolean, forWebhook = false) {
  if (process.env.KK_HOSTED_SANDBOX === "true" && (live || !hostedSandbox(process.env))) return null;
  const database = portalServerDatabase();
  const stripeKey = live ? process.env.KK_STRIPE_LIVE_SECRET_KEY : process.env.KK_STRIPE_TEST_SECRET_KEY;
  const webhookSecret = live ? process.env.KK_STRIPE_LIVE_WEBHOOK_SECRET : process.env.KK_STRIPE_TEST_WEBHOOK_SECRET;
  const origin = URL.parse((live ? process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ORIGIN : process.env.KK_PROCUREMENT_CHECKOUT_ORIGIN) ?? "");
  const enabled = (live ? process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED : process.env.KK_PROCUREMENT_TEST_CHECKOUT_ENABLED) === "true";
  if ((!enabled && !(live && forWebhook)) ||
      !database || !stripeKey || !(live ? /^(?:sk|rk)_live_/.test(stripeKey) : stripeKey.startsWith("sk_test_")) ||
      !webhookSecret?.startsWith("whsec_") ||
      !origin || origin.username || origin.password ||
      (origin.protocol !== "https:" && !(!live && origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)))) return null;

  return {
    origin: origin.origin,
    stripe: new Stripe(stripeKey, { timeout: 12_000, maxNetworkRetries: 1 }),
    webhookSecret,
    database,
  };
}

export async function findReportOrder(
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"],
  organizationId: string,
  draftId: string,
) {
  const { data: project, error: projectError } = await client.from("procurement_projects").select("id")
    .eq("organization_id", organizationId).eq("request_id", draftId).maybeSingle();
  if (!project || projectError) return { data: null, error: projectError, projectId: null };

  const result = await client.from("procurement_report_orders")
    .select("id,project_id,approved_scope,approved_at,checkout_until,amount_cents,currency,paid_at,stripe_session_id")
    .eq("organization_id", organizationId).eq("project_id", project.id).maybeSingle();
  return { data: result.data, error: result.error, projectId: project.id as string };
}
