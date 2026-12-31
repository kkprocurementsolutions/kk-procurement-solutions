"use server";
import { track } from "@/src/growth/server";
import { after } from "next/server";
import { notifySavings } from "@/src/procurement/savings-mailer";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { readBrief, savingsPrice } from "@/src/procurement/savings";
import {
  submissionEnabled,
  savingsCheckoutEnabled,
} from "@/src/procurement/portal-config";
import { owner, assessmentOrders, assessments } from "./access";
export async function save(
  org: string,
  id: string | null,
  revision: number,
  previous: string,
  form: FormData,
) {
  const { user } = await owner(org, true);

  let brief;
  try {
    brief = readBrief(form);
  } catch (e) {
    return e instanceof Error ? e.message : "Check your data.";
  }
  const table = assessments();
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
  const { data, error } = await assessments()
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
  if (!error && data && process.env.KK_SAVINGS_SANDBOX !== "true") track("Savings brief",data.id);
  if (!error && data) after(async()=>{ await notifySavings(data.id,revision+1); });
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
  const { data, error } = await assessments()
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

import { approved, order, orderSettings } from "./orders";

export async function checkout(org: string, id: string) {
  const { user } = await owner(org, true);
  const config = savingsCheckoutEnabled() ? orderSettings() : null;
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
                  name: config.live
                    ? "Procurement Savings Assessment"
                    : "Procurement Savings Assessment (sandbox)",
                },
              },
            },
          ],
        },
        { idempotencyKey: "savings-" + id },
      );
      if (config.verify(s, id) === "open") {
        const { error } = await assessmentOrders().insert({
          assessment_id: id,
          session_id: s.id,
        });
        if (!error) url = s.url;
      }
    } catch {
      url = null;
    }
  }
  redirect(url?.startsWith("https://checkout.stripe.com/") ? url : failed);
}

export async function publishSample(id: string, form: FormData) {
  const staff = await requireFulfillmentStaff(true);
  if (intakeTable() !== "savings_assessments") throw Error("Training only");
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
  const { data, error } = await assessmentOrders()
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
import { assessmentCopy, hashPdf } from "@/src/procurement/manual-assessment";
import { sections } from "./sections";
import { intakeTable } from "./access";
import { portalServerDatabase } from "@/src/procurement/portal-database";

async function prepare(id: string, form: FormData, date: string) {
  if (intakeTable() !== "savings_live_assessments") return null;
  const current = await order(id);
  if (!("report" in current) || current.report) return null;
  const db = portalServerDatabase();
  if (!db) return null;
  const { data: event } = await db
    .from("savings_live_events")
    .select("assessment_id")
    .eq("assessment_id", id)
    .eq("observed_status", "paid")
    .limit(1)
    .maybeSingle();
  if (!event) return null;
  const { data } = await assessments()
    .select("brief,feedback")
    .eq("id", id)
    .eq("status", "approved")
    .single();
  if (!data) return null;
  const pages = sections.map((_, i) =>
    String(form.get("page" + i) ?? "")
      .replace(/\r\n?/g, "\n")
      .trim(),
  );
  if (
    pages.some(
      (v, i) =>
        v.length < 20 ||
        v.length > (i ? 1700 : 700) ||
        v.includes("@@PAGE") ||
        v.includes("\0"),
    )
  )
    return null;
  const report =
    "KK8|" +
    pages
      .map(
        (v, i) => (i ? "@@PAGE " + (i + 1) + " " : "") + sections[i] + "\n" + v,
      )
      .join("\n\n");
  const bytes = await assessmentCopy(
    data.brief,
    data.feedback,
    report,
    date,
    false,
  );
  return { report, bytes, hash: hashPdf(bytes) };
}
export async function reviewCopy(id: string, form: FormData) {
  await requireFulfillmentStaff(true);
  const date = new Date().toISOString();
  const copy = await prepare(id, form, date).catch(() => null);
  return copy
    ? { pdf: copy.bytes.toString("base64"), date, hash: copy.hash }
    : null;
}

export async function publish(id: string, form: FormData) {
  const staff = await requireFulfillmentStaff(true);
  const path = "/portal/staff/savings";
  const date = String(form.get("date") ?? "");
  const age = Date.now() - Date.parse(date);
  if (
    !Number.isFinite(age) ||
    age < 0 ||
    age > 3600000 ||
    form.get("reviewed") !== "on"
  )
    redirect(path + "?error=1");
  const copy = await prepare(id, form, date).catch(() => null);
  if (!copy || copy.hash !== form.get("hash")) redirect(path + "?error=1");
  const { data, error } = await assessmentOrders()
    .update({ report: copy.report, published_at: date, published_by: staff.id })
    .eq("assessment_id", id)
    .is("published_at", null)
    .select("assessment_id")
    .maybeSingle();
  redirect(path + (error || !data ? "?error=1" : "?saved=1"));
}
