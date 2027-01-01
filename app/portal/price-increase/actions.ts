"use server";
import { revalidatePath } from "next/cache";
import { owner, database, gateway } from "@/src/price/server";
import {
  parseBrief,
  sandboxOrigin,
  checkoutParams,
  verified,
} from "@/src/price/model";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { redirect, notFound } from "next/navigation";
import { isUuid } from "@/src/procurement/intake";
const path = "/portal/price-increase";
export async function submit(form: FormData) {
  const { db, user, orgs } = await owner(true);
  const org = String(form.get("org"));
  if (!orgs.some((o) => o.id === org)) notFound();
  const brief = parseBrief(form);
  if (!brief) redirect(path + "?result=invalid");
  const { error } = await db
    .from("kk_price_test")
    .insert({ brief, org, buyer: user.id });
  redirect(path + (error ? "?result=error" : "?result=saved"));
}
export async function approve(id: string) {
  const db = database();
  const staff = await requireFulfillmentStaff(true);
  if (!isUuid(id)) notFound();
  const { error } = await db
    .from("kk_price_test")
    .update({ reviewer: staff.id, approved_at: new Date().toISOString() })
    .eq("id", id)
    .neq("buyer", staff.id)
    .is("approved_at", null)
    .select("id")
    .single();
  if (error) throw Error("Approval failed. Refresh and check the reviewer.");
  redirect("/portal/staff/price-increase");
}
export async function checkout(id: string) {
  const { db, user, orgs } = await owner(true);
  const origin = sandboxOrigin(process.env);
  if (!origin || !isUuid(id)) notFound();
  const table = () => db.from("kk_price_test");
  const { data: r, error } = await table()
    .select("org,approved_at,session_id,attempt,paid_at")
    .eq("id", id)
    .eq("buyer", user.id)
    .maybeSingle();
  if (
    error ||
    !r ||
    !orgs.some((o) => o.id === r.org) ||
    !r.approved_at ||
    r.paid_at
  )
    notFound();
  const stripe = gateway(true);
  if (!stripe) redirect(path + "?result=offline");
  let url: string | null = null;
  try {
    if (r.session_id) {
      const s = await stripe.checkout.sessions.retrieve(r.session_id);
      if (s.id !== r.session_id || !verified(s, id)) throw Error();
      if (s.status === "complete" && s.payment_status === "paid") {
        const saved = await table()
          .update({
            paid_at: new Date().toISOString(),
            intent:
              typeof s.payment_intent === "string" ? s.payment_intent : null,
          })
          .eq("id", id)
          .eq("buyer", user.id)
          .eq("org", r.org)
          .eq("session_id", s.id)
          .not("approved_at", "is", null)
          .is("paid_at", null)
          .select("id")
          .single();
        if (saved.error) throw Error();
        revalidatePath(path);
        return;
      }
      if (s.status === "open" && s.payment_status === "unpaid") url = s.url;
      else if (s.status === "expired" && s.payment_status === "unpaid") {
        const updated = await table()
          .update({ session_id: null, attempt: r.attempt + 1 })
          .eq("id", id)
          .eq("session_id", s.id)
          .is("paid_at", null)
          .select("id")
          .single();
        if (updated.error) throw Error();
        r.attempt++;
      } else throw Error();
    }
    if (!url) {
      const s = await stripe.checkout.sessions.create(
        checkoutParams(id, origin),
        { idempotencyKey: "kk-increase/" + id + "/" + r.attempt },
      );
      if (
        !verified(s, id) ||
        s.status !== "open" ||
        s.payment_status !== "unpaid" ||
        !s.url
      )
        throw Error();
      const saved = await table()
        .update({ session_id: s.id })
        .eq("id", id)
        .eq("attempt", r.attempt)
        .is("session_id", null)
        .is("paid_at", null)
        .select("id")
        .single();
      if (saved.error) throw Error();
      url = s.url;
    }
    if (new URL(url).origin !== "https://checkout.stripe.com") throw Error();
  } catch {
    redirect(path + "?result=check");
  }
  redirect(url);
}

import { calculate, reconcile, type Report } from "@/src/price/delivery";
export async function publish(id: string, form: FormData) {
  const staff = await requireFulfillmentStaff(true);
  const db = database();
  if (!isUuid(id) || form.get("review") !== "on") notFound();
  const { data: r } = await db
    .from("kk_price_test")
    .select("brief,buyer,session_id")
    .eq("id", id)
    .not("paid_at", "is", null)
    .is("report", null)
    .single();
  if (!r || r.buyer === staff.id) notFound();
  const report = JSON.parse(String(form.get("report"))) as Report;
  if (!calculate(r.brief, report)) notFound();
  const back = "/portal/staff/price-increase";
  let ok = false;
  try {
    const refunded = await reconcile(id, r.session_id);
    if (refunded < 14900) {
      const saved = await db
        .from("kk_price_test")
        .update({
          report,
          published_at: new Date().toISOString(),
          publisher: staff.id,
        })
        .eq("id", id)
        .eq("refunded", refunded)
        .is("report", null)
        .select("id")
        .single();
      ok = !!saved.data && !saved.error;
    }
  } catch {}
  redirect(back + (ok ? "?published=1" : "?blocked=1"));
}
export async function refreshPayment(id: string) {
  const { db, user, orgs } = await owner(true);
  if (!isUuid(id)) notFound();
  const { data: r } = await db
    .from("kk_price_test")
    .select("session_id")
    .eq("id", id)
    .eq("buyer", user.id)
    .in(
      "org",
      orgs.map((o) => o.id),
    )
    .not("paid_at", "is", null)
    .single();
  if (!r) notFound();
  try {
    await reconcile(id, r.session_id);
  } catch {
    redirect(path + "?result=hold");
  }
  redirect(path);
}
