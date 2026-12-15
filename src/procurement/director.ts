import { missingSubmissionFields } from "./intake.ts";
import type { SourcingWorkflowRecord } from "./sourcing-workflow.ts";

export type Brief = Record<string, string>;
type Workflow = SourcingWorkflowRecord | null;
type Stamp = { by: string; at: string };
export type Plan = {
  revision: number;
  strategy: string;
  questions: string[];
  created: Stamp;
  suggestion?: string;
  approval?: Stamp & { resolution: string };
  review?: Stamp & { runId: string; findings: string };
  entries: (Stamp & { minutes: number; cents: number; note: string })[];
};

const checks = {
  materials: "Which materials or blends are mandatory?",
  order_quantities: "How many units per SKU and per order?",
  quality_requirements: "Which acceptance criteria must the factory meet?",
  certifications: "Which certifications are required, if any?",
};

export function assess(brief: Brief, by: string, at: string): Plan {
  const questions = missingSubmissionFields(brief).map(
    (f) => "Confirm " + f.label.toLowerCase() + ".",
  );
  for (const [key, question] of Object.entries(checks)) {
    if (
      !brief[key]?.trim() ||
      /^(unknown|tbd|tbc|unsure|pending|\?+)$/i.test(brief[key].trim())
    )
      questions.push(question);
  }
  const caps = /\b(caps?|headwear|hats?)\b/i.test(brief.product_name ?? "");
  if (
    caps &&
    !/embroider|print|patch|blank|unbranded/i.test(
      [brief.product_description, brief.manufacturing_process].join(" "),
    )
  )
    questions.push("What decoration method and logo placement are required?");
  return {
    revision: 1,
    created: { by, at },
    entries: [],
    questions,
    strategy: [
      "Find manufacturers of " +
        (brief.product_name || "the requested product") +
        " for delivery to " +
        (brief.delivery_location || "a destination to confirm") +
        ".",
      "Check the supplier library first, then investigate gaps beyond it. Compare MOQ against " +
        (brief.order_quantities || "the confirmed order size") +
        " and capacity against " +
        (brief.annual_volume || "confirmed annual demand") +
        ".",
      caps
        ? "Verify cap construction, fabric performance, and decoration at the named factory."
        : "Verify the specified materials and processes at the named factory.",
      "Prioritize " +
        (brief.preferred_countries || "eligible origins") +
        ". Exclude " +
        (brief.excluded_countries || "any prohibited origins") +
        ".",
      "Record dated sources and unresolved requirements. A library miss alone cannot establish no match.",
    ].join(" "),
  };
}

export function stage(
  plan: Plan | null,
  workflow: Workflow,
  delivered = false,
) {
  if (delivered) return "Delivered";
  if (!plan) return "Assess brief";
  if (!plan.approval)
    return plan.questions.length ? "Clarification needed" : "Approve plan";
  if (!workflow) return "Supplier research";
  if (!workflow.research.some((x) => x.origin === "staff"))
    return "Evidence hold";
  return plan.review?.runId === workflow.runId
    ? "Quality review"
    : "Supplier risk";
}

export function updatePlan(
  plan: Plan,
  workflow: Workflow,
  form: FormData,
  by: string,
  at: string,
): Plan | null {
  const next = { ...plan, revision: plan.revision + 1 };
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const note = value("note");
  if (note.includes("\0") || note.length > 1200) return null;
  switch (value("intent")) {
    case "approve":
      if (
        plan.approval ||
        workflow ||
        value("confirmed") !== "on" ||
        (plan.questions.length && note.length < 10)
      )
        return null;
      return { ...next, approval: { by, at, resolution: note } };
    case "review":
      if (
        !workflow ||
        stage(plan, workflow) !== "Supplier risk" ||
        value("confirmed") !== "on" ||
        note.length < 10
      )
        return null;
      return {
        ...next,
        review: { by, at, runId: workflow.runId, findings: note },
      };
    case "log": {
      if (
        !note ||
        note.length > 240 ||
        plan.entries.length >= 100 ||
        !/^\d{1,4}$/.test(value("minutes")) ||
        !/^\d{1,5}(\.\d{1,2})?$/.test(value("cost"))
      )
        return null;
      const minutes = Number(value("minutes"));
      const cents = Math.round(Number(value("cost")) * 100);
      if (minutes > 1440 || !(minutes || cents)) return null;
      return {
        ...next,
        entries: [...plan.entries, { by, at, minutes, cents, note }],
      };
    }
    default:
      return null;
  }
}
