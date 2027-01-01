import { reconcile } from "@/src/price/delivery";
import { database, gateway } from "@/src/price/server";
import { marker, verified } from "@/src/price/model";
import { isUuid } from "@/src/procurement/intake";
export async function POST(req: Request) {
  const stripe = gateway();
  if (!stripe) return new Response(null, { status: 404 });
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
      process.env.KK_PRICE_STRIPE_TEST_WEBHOOK_SECRET!,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.livemode) return new Response(null, { status: 400 });
  if (
    event.type === "refund.created" ||
    event.type === "refund.updated" ||
    event.type === "refund.failed" ||
    event.type === "charge.refunded"
  ) {
    const intent = event.data.object.payment_intent;
    if (typeof intent === "string") {
      const { data, error } = await database()
        .from("kk_price_test")
        .select("id,session_id")
        .eq("intent", intent)
        .maybeSingle();
      if (error) return new Response(null, { status: 503 });
      if (data)
        try {
          await reconcile(data.id, data.session_id);
        } catch {
          return new Response(null, { status: 503 });
        }
    }
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object,
      id = s.client_reference_id;
    if (s.metadata?.product !== marker)
      return new Response(null, { status: 204 });
    if (
      !id ||
      !isUuid(id) ||
      !verified(s, id) ||
      s.status !== "complete" ||
      s.payment_status !== "paid"
    )
      return new Response(null, { status: 400 });
    const db = database();
    const match = () => db.from("kk_price_test");
    const saved = await match()
      .update({ paid_at: new Date().toISOString() })
      .eq("id", id)
      .eq("session_id", s.id)
      .not("approved_at", "is", null)
      .is("paid_at", null)
      .select("id")
      .maybeSingle();
    if (saved.error) return new Response(null, { status: 503 });
    if (!saved.data) {
      const prior = await match()
        .select("paid_at")
        .eq("id", id)
        .eq("session_id", s.id)
        .maybeSingle();
      if (!prior.data?.paid_at) return new Response(null, { status: 503 });
    }
    try {
      await reconcile(id, s.id);
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  return new Response(null, { status: 204 });
}
