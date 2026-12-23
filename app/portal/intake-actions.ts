"use server";

import { reportBrief } from "@/src/procurement/report-brief";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { isUuid } from "@/src/procurement/intake";

export async function recordDecision(
  target: string,
  expected: number,
  decision: "question" | "reply" | "approve",
  _state: string,
  form: FormData,
) {
  const actor =
    decision === "reply"
      ? (await requirePortalUser(true)).user
      : await requireFulfillmentStaff(true);
  const content = String(form.get("content") ?? "").trim();
  if (
    !isUuid(target) ||
    !Number.isSafeInteger(expected) ||
    expected < 0 ||
    !["question", "reply", "approve"].includes(decision)
  )
    return "Invalid request.";
  if (
    !content ||
    content.length > 3000 ||
    (decision === "approve" &&
      (content.length < 10 || form.get("confirm") !== "on"))
  )
    return "Check your message and confirm the agreed scope before approving.";
  const db = portalServerDatabase();
  if (!db) return "Review is unavailable.";
  if (decision === "approve" && process.env.KK_MANUAL_PDF_ENABLED === "true") {
    const current = await db.from("staff_intake_queue").select("details").eq("id", target).maybeSingle();
    if (current.error || !current.data?.details) return "Unable to verify the brief. Refresh before approving.";
    const checked = reportBrief(current.data.details, content);
    if (!checked.brief) return checked.error;
  }
  const { data, error } = await db.rpc("record_intake_decision", {
    target,
    expected,
    decision,
    content,
    actor_id: actor.id,
  });
  if (error) return "Unable to save. Try again.";
  if (data !== true)
    return "This request has changed or is unavailable. Refresh before continuing.";
  revalidatePath("/portal/staff/intake");
  revalidatePath(
    "/portal/workspace/[organizationId]/draft/[draftId]/review",
    "page",
  );
  if (decision === "approve") redirect("/portal/staff/intake?tab=payment");
  return "";
}
