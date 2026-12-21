import { sandbox } from "@/app/portal/savings/access";
import { settings } from "@/app/portal/savings/orders";
import { eventObservation } from "@/src/procurement/savings-payment";

export async function POST(request: Request) {
  const config = settings();
  const secret = process.env.KK_SAVINGS_STRIPE_TEST_WEBHOOK_SECRET;
  if (!config || !secret?.startsWith("whsec_"))
    return new Response(null, { status: 404 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });
  let event;
  try {
    event = config.stripe.webhooks.constructEvent(
      await request.text(),
      signature,
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.livemode !== false) return new Response(null, { status: 400 });
  const db = sandbox();
  try {
    const observation = await eventObservation(
      event,
      config.stripe,
      async (id) => {
        const { data, error } = await db
          .from("savings_test_orders")
          .select("session_id")
          .eq("assessment_id", id)
          .maybeSingle();
        if (error) throw error;
        return data?.session_id ?? null;
      },
    );
    if (observation) {
      const { error } = await db
        .from("savings_test_events")
        .insert(observation);
      if (error && error.code !== "23505") throw error;
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
