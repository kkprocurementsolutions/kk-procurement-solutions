"use server";

import { redirect } from "next/navigation";
import { Resend } from "resend";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { reportHasReviewedCitation, type SourcingWorkflowRecord } from "@/src/procurement/sourcing-workflow";

export async function manageRfq(orderId: string, citation: string, intent: "save" | "approve" | "send" | "response", form: FormData) {
  const reviewer = await requireFulfillmentStaff(true);
  const db = portalServerDatabase();
  if (!db || !isUuid(orderId) || process.env.KK_PROCUREMENT_RFQ_ENABLED !== "true") redirect("/portal/staff");
  const finish = (result: string): never =>
    redirect(`/portal/staff/orders/${orderId}/rfq?supplier=${encodeURIComponent(citation)}&result=${result}`);

  const { data: order, error: orderError } = await db.from("procurement_report_orders")
    .select("research_workflow, report_text, stripe_session_id").eq("id", orderId)
    .eq("fulfillment_status", "delivered").not("paid_at", "is", null).maybeSingle();
  const workflow = order?.research_workflow as SourcingWorkflowRecord | null | undefined;
  const lead = workflow?.research.find((record) => record.origin === "staff" && record.citation === citation);
  if (orderError || !order?.report_text || workflow?.quality.status !== "approved" ||
      !lead || !reportHasReviewedCitation(order.report_text, [lead])) return finish("failed");

  const target = () => db.from("procurement_rfqs");
  const { data: rfq, error: findError } = await target().select("*")
    .eq("order_id", orderId).eq("citation", citation).maybeSingle();
  if (findError) return finish("failed");
  const field = (name: string) => String(form.get(name) ?? "").trim();

  if (intent === "save") {
    const recipient = field("recipient");
    const subject = field("subject");
    const body = field("body");
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient) || recipient.length > 254 ||
        !subject || subject.length > 200 || /[\r\n\0]/.test(subject) || !body || body.length > 12000 || body.includes("\0")) {
      return finish("invalid");
    }
    const fields = { recipient, subject, body, revision: crypto.randomUUID() };
    const write = rfq
      ? target().update(fields).eq("id", rfq.id).eq("status", "draft")
      : target().insert({ ...fields, order_id: orderId, citation, supplier_name: lead.name });
    const { data, error } = await write.select("id").maybeSingle();
    return finish(error || !data ? "failed" : "saved");
  }

  if (!rfq) return finish("failed");
  if (intent === "approve") {
    if (form.get("confirmed") !== "on" || form.get("revision") !== rfq.revision ||
        /\[(Insert|Enter)\b/i.test(rfq.body)) return finish("approval_required");
    const { data, error } = await target().update({ status: "approved", approved_by: reviewer.id, approved_at: new Date().toISOString() })
      .eq("id", rfq.id).eq("status", "draft").eq("revision", rfq.revision)
      .select("id").maybeSingle();
    return finish(error || !data ? "failed" : "approved");
  }

  if (intent === "response") {
    const response = field("response");
    if (!response || response.length > 12000 || response.includes("\0")) return finish("invalid");
    const { data, error } = await target().update({ status: "responded", response_text: response, responded_at: new Date().toISOString() })
      .eq("id", rfq.id).eq("status", "sent").select("id").maybeSingle();
    return finish(error || !data ? "failed" : "recorded");
  }

  const mode = process.env.KK_PROCUREMENT_RFQ_SEND_MODE;
  const from = process.env.KK_PROCUREMENT_RFQ_FROM;
  const replyTo = process.env.KK_PROCUREMENT_RFQ_REPLY_TO;
  const resendKey = process.env.RESEND_API_KEY;
  if (intent !== "send" || form.get("confirmed") !== "on" || (mode !== "sandbox" && mode !== "live")) return finish("send_disabled");
  if (mode === "live" && (!from || !replyTo || !resendKey || !order.stripe_session_id?.startsWith("cs_live_"))) return finish("send_disabled");

  const { data: claimed, error: claimError } = await target().update({ status: "sending", send_mode: mode })
    .eq("id", rfq.id).eq("status", "approved").select("id").maybeSingle();
  if (claimError || !claimed) return finish("failed");

  let providerId: string | null = null;
  if (mode === "live" && from && replyTo && resendKey) {
    try {
      const { data, error } = await new Resend(resendKey).emails.send({
        from, replyTo, to: rfq.recipient, subject: rfq.subject, text: rfq.body,
      }, { idempotencyKey: `procurement-rfq/${rfq.id}` });
      if (!error && data) providerId = data.id;
    } catch {
      // Leave ambiguous delivery for reconciliation before any resend.
    }
  }

  const accepted = mode === "sandbox" || providerId !== null;
  const { data: saved, error: sendError } = await target().update(accepted
    ? { status: "sent", sent_at: new Date().toISOString(), provider_id: providerId }
    : { status: "send_review" })
    .eq("id", rfq.id).eq("status", "sending").select("id").maybeSingle();
  return finish(sendError || !saved || !accepted ? "send_review" : mode === "sandbox" ? "simulated" : "sent");
}
