import { track } from "@/src/growth/server";
import { scheduleNotifications } from "@/src/procurement/notifications-server";
import { paidNotice } from "@/src/procurement/notifications";
import Stripe from "stripe";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { liveEventObservation } from "@/src/procurement/savings-payment";

// Refund reconciliation must remain independent of checkout availability.
export async function POST(request: Request) {
  const key = process.env.KK_SAVINGS_STRIPE_LIVE_KEY;
  const secret = process.env.KK_SAVINGS_STRIPE_LIVE_WEBHOOK_SECRET;
  if (
    process.env.KK_SAVINGS_LIVE_WEBHOOK_ENABLED !== "true" ||
    process.env.VERCEL_ENV !== "production" ||
    process.env.VERCEL_PROJECT_ID !== "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !==
      "https://wugnlrrdohzuvcacrmhf.supabase.co" ||
    process.env.KK_SAVINGS_SANDBOX === "true" ||
    !key?.startsWith("rk_live_") ||
    !secret?.startsWith("whsec_")
  )
    return new Response(null, { status: 404 });
  const stripe = new Stripe(key, { timeout: 15000, maxNetworkRetries: 1 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      signature,
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.livemode !== true) return new Response(null, { status: 400 });
  const db = portalServerDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    const observation = await liveEventObservation(
      event,
      stripe,
      async (id) => {
        const { data, error } = await db
          .from("savings_live_orders")
          .select("session_id")
          .eq("assessment_id", id)
          .maybeSingle();
        if (error) throw error;
        return data?.session_id ?? null;
      },
    );
    if (observation) {
      const { error } = await db
        .from("savings_live_events")
        .insert(observation);
      if (error && error.code !== "23505") throw error;
      if (!error && observation.event_type === "checkout.session.completed" && observation.observed_status === "paid") {
        track("Savings paid",observation.assessment_id,"Savings brief");
        scheduleNotifications([paidNotice("savings",observation.assessment_id)]);
      }
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
