"use server";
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
