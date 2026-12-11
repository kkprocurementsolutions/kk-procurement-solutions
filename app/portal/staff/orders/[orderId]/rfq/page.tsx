import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { CostForm } from "./cost-form";
import { manageRfq } from "./actions";
import { reportHasReviewedCitation, type SourcingWorkflowRecord } from "@/src/procurement/sourcing-workflow";

export default async function RfqDraftPage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ supplier?: string; result?: string }>;
}) {
  await requireFulfillmentStaff();
  const { orderId } = await params;
  const database = portalServerDatabase();
  if (!database || !isUuid(orderId)) notFound();

  const { data: order, error } = await database.from("procurement_report_orders")
    .select("research_workflow, report_text")
    .eq("id", orderId)
    .eq("fulfillment_status", "delivered")
    .not("paid_at", "is", null)
    .maybeSingle();
  if (error) throw new Error("The approved order could not be loaded");
  const workflow = order?.research_workflow as SourcingWorkflowRecord | null | undefined;
  const report = order?.report_text;
  if (!workflow || workflow.quality.status !== "approved" || !report) notFound();

  const suppliers = workflow.research.filter((lead) =>
    lead.origin === "staff" && reportHasReviewedCitation(report, [lead]));
  const { supplier, result } = await searchParams;
  const selected = suppliers.find((lead) => lead.citation === supplier);
  const tracking = process.env.KK_PROCUREMENT_RFQ_ENABLED === "true";
  const mode = process.env.KK_PROCUREMENT_RFQ_SEND_MODE;
  const rfqQuery = tracking && selected && await database.from("procurement_rfqs").select("*")
    .eq("order_id", orderId).eq("citation", selected.citation).maybeSingle();
  const rfq = rfqQuery ? rfqQuery.data : null;
  const costQuery = tracking && suppliers.length > 0 && await database.from("procurement_rfqs").select("id,citation,response_text")
    .eq("order_id", orderId).eq("status", "responded").in("citation", suppliers.map(({ citation }) => citation));
  const responses = (costQuery && costQuery.data || []).flatMap(({ id, citation, response_text }) => {
    const name = suppliers.find((lead) => lead.citation === citation)?.name;
    return name && response_text ? [{ id, name, text: response_text }] : [];
  });
  const messages: Record<string, string> = {
    saved: "Draft saved for staff review.", approved: "Staff approval recorded. Review the delivery mode before submitting.",
    simulated: "Sandbox send recorded. No email was transmitted.", sent: "Email accepted by the delivery provider.",
    recorded: "Supplier response recorded.", invalid: "Check the recipient and required fields.",
    approval_required: "Review the current saved draft and replace all placeholders before approving.",
    send_disabled: "Sending is unavailable for this order or configuration.",
    send_review: "Delivery requires reconciliation. Check the provider before resending.",
    failed: "The RFQ update couldn’t be saved.",
  };
  const message = result && Object.hasOwn(messages, result) ? messages[result] : null;
  const fieldClass = "w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-sm text-slate-100";
  const buttonClass = "justify-self-start rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950";
  const draft = selected && [
    `Hello ${selected.name} team,`,
    "Please provide a quotation for the requirements below.",
    "Approved product and specifications\n[Insert the supplier-facing brief and approved attachments.]",
    "Order quantities and delivery\n[Enter quantity per SKU, requested delivery date and destination.]",
    "Please include\n- Itemized unit prices by SKU and quantity tier\n- Minimum order quantities, tooling and sample fees\n- Sample and production lead times and available capacity\n- Named factory, production origin and subcontracted operations\n- Delivery terms, payment terms and quote validity\n- Quality documentation and sample approval process",
    "Response due\n[Enter the deadline and reply address.]",
    "Thank you,\nKK Procurement Solutions",
  ].join("\n\n");

  return (
    <>
      <Link href={`/portal/staff#order-${orderId}`} className="text-sm font-semibold text-sky-300 hover:underline">← Report fulfillment</Link>
      <h1 className="mt-5 text-4xl font-bold tracking-tight">Prepare an RFQ</h1>
      <p className="mt-2 text-slate-300">Choose a cited supplier and prepare a quote request for staff review.</p>
      {message && <p role="status" className="mt-4 text-sky-200">{message}</p>}
      {!suppliers.length ? <p className="mt-5 text-amber-200">The published report has no eligible supplier citations.</p> : (
        <form className="mt-5 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm font-semibold">Supplier
            <select name="supplier" defaultValue={selected?.citation ?? ""} required className="rounded-lg border border-slate-600 bg-slate-950 p-2">
              <option value="" disabled>Select a supplier</option>
              {suppliers.map((lead) => <option key={lead.citation} value={lead.citation}>{lead.name}</option>)}
            </select>
          </label>
          <button className="rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950">Prepare draft</button>
        </form>
      )}
      {selected && (
        <section className="mt-7 grid max-w-3xl gap-3 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold">Quote request for {selected.name}</h2>
          {rfqQuery && rfqQuery.error ? (
            <p role="alert" className="text-amber-200">Saved RFQs couldn’t be loaded.</p>
          ) : !tracking ? (
            <label className="grid gap-2 text-sm font-semibold">Editable RFQ draft
              <textarea key={selected.citation} rows={20} defaultValue={draft} className={fieldClass} />
            </label>
          ) : (
            <>
              {rfq && <p className="text-sm text-slate-300">Status: {rfq.status.replaceAll("_", " ")}{rfq.send_mode === "sandbox" ? " · simulated delivery" : ""}</p>}
              {(!rfq || rfq.status === "draft") ? (
                <form key={selected.citation} action={manageRfq.bind(null, orderId, selected.citation, "save")} className="grid gap-3">
                  <label className="grid gap-1 text-sm font-semibold">Supplier email
                    <input type="email" name="recipient" required maxLength={254} defaultValue={rfq?.recipient} className={fieldClass} />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">Subject
                    <input name="subject" required maxLength={200} defaultValue={rfq?.subject ?? "Request for quotation"} className={fieldClass} />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">RFQ body
                    <textarea name="body" rows={15} required maxLength={12000} defaultValue={rfq?.body ?? draft} className={fieldClass} />
                  </label>
                  <button className={buttonClass}>Save for review</button>
                </form>
              ) : (
                <div className="grid gap-2 text-sm text-slate-200">
                  <p>To {rfq.recipient}</p><p className="font-semibold">{rfq.subject}</p>
                  <p className="whitespace-pre-wrap break-words">{rfq.body}</p>
                </div>
              )}
              {rfq?.status === "draft" && (
                <form action={manageRfq.bind(null, orderId, selected.citation, "approve")} className="grid gap-3 border-t border-slate-700 pt-4">
                  <input type="hidden" name="revision" value={rfq.revision} />
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="confirmed" required /> I verified the recipient and approved the saved message for supplier sharing.
                  </label>
                  <button className={buttonClass}>Approve saved draft</button>
                </form>
              )}
              {rfq?.status === "approved" && (mode === "sandbox" || mode === "live") && (
                <form action={manageRfq.bind(null, orderId, selected.citation, "send")} className="grid gap-3 border-t border-slate-700 pt-4">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="confirmed" required />
                    {mode === "sandbox" ? "Record a simulated send without emailing the supplier." : "Send the approved message to the displayed recipient."}
                  </label>
                  <button className={buttonClass}>{mode === "sandbox" ? "Simulate send" : "Send approved RFQ"}</button>
                </form>
              )}
              {rfq?.status === "sent" && (
                <form action={manageRfq.bind(null, orderId, selected.citation, "response")} className="grid gap-3 border-t border-slate-700 pt-4">
                  <label className="grid gap-1 text-sm font-semibold">Supplier response or quote summary
                    <textarea name="response" rows={5} required maxLength={12000} className={fieldClass} />
                  </label>
                  <button className={buttonClass}>Record response</button>
                </form>
              )}
              {rfq?.responded_at && <p className="whitespace-pre-wrap break-words text-sm text-slate-200">{rfq.response_text}</p>}
            </>
          )}
        </section>
      )}
      {costQuery && costQuery.error
        ? <p role="alert" className="mt-5 text-amber-200">Responses for Cost Analysis couldn’t be loaded.</p>
        : tracking && <CostForm orderId={orderId} responses={responses} />}
      {workflow.negotiation?.quality.status === "approved" && (
        <section className="mt-7 grid max-w-5xl gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold">Negotiation Strategy</h2>
          <p className="text-sm text-slate-300">
            {workflow.negotiation.simulated ? "Sandbox counteroffers. " : ""}
            Quality Control approved these staff-only drafts for review. They are unsent.
          </p>
          {workflow.negotiation.drafts.map((draft) => (
            <details key={draft.rfqId} className="rounded-lg border border-slate-700 p-3 text-sm">
              <summary className="cursor-pointer font-semibold">{draft.supplier}</summary>
              <h3 className="mt-3 font-semibold">{draft.subject}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-slate-200">{draft.body}</p>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
