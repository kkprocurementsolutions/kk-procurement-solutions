"use server";

import { redirect } from "next/navigation";
import { missingSubmissionFields } from "@/src/procurement/intake";
import { assess, updatePlan, type Plan } from "@/src/procurement/director";
import { directorAdvice } from "@/src/procurement/director-advice";
import { project } from "./project";

export async function saveProject(
  id: string,
  revision: number,
  run: string,
  page: number,
  form: FormData,
) {
  const { db, actor, brief, plan, workflow, order } = await project(id, true);
  const path = "/portal/staff/orders/" + id + "/director?page=" + page;
  if ((plan?.revision ?? 0) !== revision || (workflow?.runId ?? "") !== run)
    redirect(path + "&result=stale");
  const at = new Date().toISOString();
  const intent = form.get("intent");
  let next: Plan | null = null;
  if (!plan && !workflow && intent === "create")
    next = assess(brief, actor.id, at);
  else if (
    plan &&
    intent === "advise" &&
    !plan.approval &&
    !plan.suggestion &&
    form.get("confirmed") === "on"
  ) {
    const suggestion = await directorAdvice(
      String(form.get("synopsis") ?? "").trim(),
      process.env.KK_DIRECTOR_OPENAI_KEY ?? "",
      process.env.KK_DIRECTOR_MODEL ?? "",
    );
    if (!suggestion) redirect(path + "&result=provider");
    next = { ...plan, revision: revision + 1, suggestion };
  } else if (
    plan &&
    !(intent === "approve" && missingSubmissionFields(brief).length)
  ) {
    next = updatePlan(plan, workflow, form, actor.id, at);
  }
  if (!next) redirect(path + "&result=invalid");
  let query = db
    .from("procurement_report_orders")
    .update({ director_plan: next })
    .eq("id", id)
    .eq("stripe_session_id", order.stripe_session_id)
    .eq("fulfillment_status", order.fulfillment_status)
    .not("paid_at", "is", null)
    .is("manual_refund_status", null)
    .is("refund_status", null);
  query = plan
    ? query.eq("director_plan->>revision", String(revision))
    : query.is("director_plan", null);
  query = workflow
    ? query.eq("research_workflow->>runId", run)
    : query.is("research_workflow", null);
  const { data, error } = await query.select("id").maybeSingle();
  redirect(path + "&result=" + (error ? "error" : data ? "saved" : "stale"));
}
