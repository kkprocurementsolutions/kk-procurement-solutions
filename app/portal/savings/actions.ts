"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { readBrief, savingsPrice } from "@/src/procurement/savings";
import { submissionEnabled } from "@/src/procurement/portal-config";
import { owner, sandbox } from "./access";
export async function save(
  org: string,
  id: string | null,
  revision: number,
  previous: string,
  form: FormData,
) {
  const { user } = await owner(org, true);
  const db = sandbox();
  let brief;
  try {
    brief = readBrief(form);
  } catch (e) {
    return e instanceof Error ? e.message : "Check your data.";
  }
  const table = db.from("savings_assessments");
  const q = id
    ? table
        .update({
          brief,
          status: "draft",
          revision: revision + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("organization_id", org)
        .eq("created_by", user.id)
        .eq("revision", revision)
        .in("status", ["draft", "clarify"])
    : table.insert({
        brief,
        organization_id: org,
        created_by: user.id,
        price_cents: savingsPrice,
      });
  const { data, error } = await q.select("id").maybeSingle();
  if (error || !data)
    return "Draft could not be saved. Check for another open assessment or reload before trying again.";
  redirect("/portal/workspace/" + org + "/savings");
}
export async function submit(
  org: string,
  id: string,
  revision: number,
  form: FormData,
) {
  const { user } = await owner(org, true);
  const path = "/portal/workspace/" + org + "/savings";
  if (!submissionEnabled() || form.get("confirm") !== "on")
    redirect(path + "?error=1");
  const { data, error } = await sandbox()
    .from("savings_assessments")
    .update({
      status: "submitted",
      revision: revision + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org)
    .eq("created_by", user.id)
    .eq("id", id)
    .eq("revision", revision)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  redirect(path + (error || !data ? "?error=1" : ""));
}
export async function decide(id: string, revision: number, form: FormData) {
  const { id: reviewer } = await requireFulfillmentStaff(true);
  const status = form.get("decision");
  const feedback = String(form.get("feedback") ?? "").trim();
  const path = "/portal/staff/savings";
  if (
    (status !== "clarify" && status !== "approved") ||
    feedback.length < 10 ||
    feedback.length > 800
  )
    redirect(path + "?error=1");
  const { data, error } = await sandbox()
    .from("savings_assessments")
    .update({
      status,
      feedback,
      reviewer,
      revision: revision + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("revision", revision)
    .eq("status", "submitted")
    .select("id")
    .maybeSingle();
  redirect(path + (error || !data ? "?error=1" : "?saved=1"));
}

import { approved, order, settings } from "./orders";
import { paymentState } from "@/src/procurement/savings-payment";

export async function checkout(org: string, id: string) {
  const { user } = await owner(org, true);
  const config = settings();
  const path = "/portal/workspace/" + org + "/savings";
  const failed = path + "?checkoutError=1";
  if (
    !config ||
    (await headers()).get("origin") !== config.origin ||
    !(await approved(org, id, user.id))
  )
    redirect(failed);
  const back = config.origin + path;
  const success = back + "?checkout=return#assessment-" + id;
  const cancel = back + "?checkout=cancel#assessment-" + id;
  const current = await order(id);
  let url =
    current.state === "open" &&
    current.returnUrl === success &&
    current.cancelUrl === cancel
      ? current.url
      : null;
  if (current.state === "new") {
    try {
      const s = await config.stripe.checkout.sessions.create(
        {
          mode: "payment",
          payment_intent_data: {
            metadata: { assessment: id, product: "savings" },
          },
          payment_method_types: ["card"],
          success_url: success,
          cancel_url: cancel,
          metadata: { assessment: id, product: "savings" },
          line_items: [
            {
              quantity: 1,
              price_data: {
                unit_amount: savingsPrice,
                currency: "usd",
                product_data: {
                  name: "Procurement Savings Assessment (sandbox)",
                },
              },
            },
          ],
        },
        { idempotencyKey: "savings-" + id },
      );
      if (paymentState(s, id) === "open") {
        const { error } = await sandbox()
          .from("savings_test_orders")
          .insert({ assessment_id: id, session_id: s.id });
        if (!error) url = s.url;
      }
    } catch {
      url = null;
    }
  }
  redirect(url?.startsWith("https://checkout.stripe.com/") ? url : failed);
}

export async function publish(id: string, form: FormData) {
  const staff = await requireFulfillmentStaff(true);
  const report = String(form.get("report") ?? "").trim();
  const path = "/portal/staff/savings";
  const current = await order(id);
  if (
    !("report" in current) ||
    current.report ||
    report.length < 80 ||
    report.length > 15000 ||
    form.get("reviewed") !== "on"
  )
    redirect(path + "?error=1");
  const { data, error } = await sandbox()
    .from("savings_test_orders")
    .update({
      report,
      published_at: new Date().toISOString(),
      published_by: staff.id,
    })
    .eq("assessment_id", id)
    .is("published_at", null)
    .select("assessment_id")
    .maybeSingle();
  redirect(path + (error || !data ? "?error=1" : "?saved=1"));
}
