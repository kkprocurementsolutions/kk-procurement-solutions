import "server-only";
import Stripe from "stripe";
import { savingsTestOrigin } from "@/src/procurement/portal-config";
import { paymentState, refundCents } from "@/src/procurement/savings-payment";
import { sandbox } from "./access";

export function settings() {
  const key = process.env.KK_SAVINGS_STRIPE_TEST_KEY;
  const origin = savingsTestOrigin();
  if (!origin || !key?.startsWith("sk_test_")) return null;
  return {
    origin,
    stripe: new Stripe(key, {
      httpClient: Stripe.createFetchHttpClient(),
      timeout: 15000,
      maxNetworkRetries: 1,
    }),
  };
}

// Call only after checking staff access or the owner of this approved assessment.
export async function order(id: string) {
  const config = settings();
  if (!config) return { state: "disabled" } as const;
  const { data, error } = await sandbox()
    .from("savings_test_orders")
    .select("session_id,report,published_at")
    .eq("assessment_id", id)
    .maybeSingle();
  if (error) return { state: "unverified" } as const;
  if (!data) return { state: "new" } as const;
  try {
    const session = await config.stripe.checkout.sessions.retrieve(
      data.session_id,
      { expand: ["payment_intent.latest_charge"] },
    );
    if (session.id !== data.session_id) return { state: "unverified" } as const;
    const state = paymentState(session, id);
    if (state === "paid" || state === "partial")
      return {
        state,
        refunded: refundCents(session),
        report: data.report as string | null,
        date: data.published_at as string | null,
      };
    if (state === "open")
      return {
        state,
        url: session.url,
        returnUrl: session.success_url,
        cancelUrl: session.cancel_url,
      };
    return { state };
  } catch {
    return { state: "unverified" } as const;
  }
}

export async function approved(org: string, id: string, user: string) {
  const { data, error } = await sandbox()
    .from("savings_assessments")
    .select("id")
    .eq("id", id)
    .eq("organization_id", org)
    .eq("created_by", user)
    .eq("status", "approved")
    .maybeSingle();
  return !error && !!data;
}
