import {sandboxOrigin} from "@/src/price/model";
import { reportDeliveryEstimate, reportWindow } from "@/src/procurement/report-delivery";
import { savingsIntakeTable } from "@/src/procurement/portal-config";
import type { Metadata } from "next";
import Link from "next/link";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { supplierSearchConfigured } from "@/src/procurement/supplier-web-search";
import { researchDraftsEnabled, sourcingWorkflowsEnabled, supplierLibraryEnabled } from "@/src/procurement/portal-config";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import type { SourcingWorkflowRecord } from "@/src/procurement/sourcing-workflow";
import { reviewSandboxRefund } from "./refund-actions";
import { testCheckoutConfig } from "@/src/procurement/stripe-checkout";
import { saveFulfillment } from "./actions";

export const metadata: Metadata = { title: "Staff fulfillment" };

const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/New_York" });
const feedback: Record<string, string> = {
  started: "The order is now in progress.",
  drafted: "A private research draft is ready for review.",
  clarify: "The submitted request is missing required sourcing details. Review the intake before generating a draft.",
  workflow_ready: "Workflow results saved. Review the supplier evidence and quality checks before publishing.",
  workflow_input: "Enter a supplier-library search, valid supplier evidence, or an approved public search query.",
  library_failed: "The supplier library couldn’t be searched. Try again.",
  search_failed: "The search couldn’t finish. Retry or enter supplier evidence manually.",
  quality_hold: "Publication requires a current review and at least one citation from staff-verified evidence.",
  preference_hold: "Review the supplier list, aliases and domains. Benchmark reports need the named supplier and two source domains.",
  published: "The report is available to the workspace owner.",
  layout_hold: "PDF layout failed. Check text lengths and font support before retrying.",
  packet_hold: "Report held. Check the order ID, evidence, exclusions and required report fields.",
  invalid: "Enter a report between 1 and 60,000 characters.",
  refund_ineligible: "This order is not eligible for a sandbox refund. Review the current research and approval.",
  refund_succeeded: "Stripe confirmed the sandbox refund. The confirmation is available in the customer portal.",
  refund_pending: "Stripe has not completed the refund yet. Check the refund status again.",
  refund_review: "The refund needs reconciliation. Check Stripe before taking further action.",
  changed: "The order has already changed. Check its current status below.",
  failed: "The update couldn’t be saved. Try again.",
};

export default async function StaffDashboard({ searchParams }: {
  searchParams: Promise<{ page?: string; result?: string }>;
}) {
  await requireFulfillmentStaff();
  const { page: pageParam, result } = await searchParams;
  const requestedPage = Number(pageParam ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 100_000
    ? requestedPage : 1;
  const offset = (page - 1) * pageSize;
  const database = portalServerDatabase();
  const draftsEnabled = researchDraftsEnabled();
  const sandboxRefundEnabled = Boolean(testCheckoutConfig());
  const orderTable = database?.from("procurement_report_orders");
  const workflowEnabled = sourcingWorkflowsEnabled();
  const libraryEnabled = supplierLibraryEnabled();
  const searchEnabled = workflowEnabled && !libraryEnabled && supplierSearchConfigured();
  const orderQuery = workflowEnabled
    ? orderTable?.select("id, organization_id, approved_scope, approved_at, paid_at, stripe_session_id, refund_status, manual_refund_status, fulfillment_status, report_delivered_at, research_draft, research_workflow")
    : draftsEnabled
    ? orderTable?.select("id, organization_id, approved_scope, approved_at, paid_at, stripe_session_id, refund_status, manual_refund_status, fulfillment_status, report_delivered_at, research_draft")
    : orderTable?.select("id, organization_id, approved_scope, approved_at, paid_at, stripe_session_id, refund_status, manual_refund_status, fulfillment_status, report_delivered_at");
  const orders = orderQuery && await orderQuery
    .not("paid_at", "is", null)
    .order("paid_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize);
  const ids = orders?.data?.map(o => o.id) ?? [];
  const prefs = ids.length ? await database?.from("paid_order_research_inputs").select("order_id,supplier_search,supplier_list").in("order_id",ids) : null;
  if (prefs?.error) throw Error("Cannot verify supplier preferences");
  const exact = process.env.KK_MANUAL_PDF_ENABLED === "true";
  const message = result && Object.hasOwn(feedback, result) ? feedback[result] : null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/portal/workspace" className="text-sm font-semibold text-sky-300 hover:underline">← Your workspaces</Link>
        {sandboxOrigin(process.env) && <Link href="/portal/staff/price-increase" className="text-teal-300">Price Increase Analyzer · Sandbox</Link>}
        <Link href="/portal/staff/sales" className="text-sm font-semibold text-teal-300 hover:underline">Sales CRM →</Link>
        <Link href="/portal/staff/sales/campaigns" className="text-sm font-semibold text-teal-300 hover:underline">Campaign review →</Link>
        <Link href="/portal/staff/intake" className="text-sm font-semibold text-sky-300 hover:underline">Review intake and unpaid orders →</Link>
        {savingsIntakeTable() && <Link className="text-sky-300" href="/portal/staff/savings">Savings assessment queue</Link>}
        {libraryEnabled && <Link href="/portal/staff/suppliers" className="text-sm font-semibold text-sky-300 hover:underline">Supplier evidence library</Link>}
      </div>
      <h1 className="mt-5 text-4xl font-bold tracking-tight">Report fulfillment</h1><p className="my-4 rounded border border-teal-700 p-4">Manual fulfillment · For the first 10 paid orders across both products, record the owner, approved scope, payment, due date and PDF review in the launch log. Release only after checking the recipient and matching payment. Continue manual review until a separate decision.</p>
      <p className="mt-2 text-slate-300">Manage paid Supplier Discovery Report orders.</p>
      {message && <p role="status" className="mt-5 rounded-lg border border-slate-700 bg-slate-900 p-4">{message}</p>}
      {(!orders || orders.error) && (
        <p role="alert" className="mt-5 text-amber-200">Paid orders couldn’t be loaded. Refresh to try again.</p>
      )}
      {orders?.data?.length === 0 && <p className="mt-5 text-slate-300">No paid orders on this page.</p>}
      <div className="mt-7 grid gap-4">
        {orders?.data?.slice(0, pageSize).map((order) => {
          const pref = prefs?.data?.find(p => p.order_id === order.id);
          const draft = "research_draft" in order && typeof order.research_draft === "string" ? order.research_draft : null;
          const workflow = "research_workflow" in order ? order.research_workflow as SourcingWorkflowRecord | null : null;
          const sourceRows = workflow?.research?.filter((lead) => lead.origin === "staff" && !lead.libraryReviewedOn)
            .map(({ name, url, observation }) => `${name} | ${url} | ${observation}`).join("\n");
          const headingId = `order-${order.id}`;
          const delivery = reportWindow(order.approved_at);
          const refundStatus = order.refund_status ?? order.manual_refund_status;
          const refundHold = refundStatus === "pending" || refundStatus === "succeeded" || refundStatus === "review";
          const status = refundStatus === "succeeded" ? "Refund confirmed"
            : refundHold ? "Refund under review"
            : order.fulfillment_status === "delivered" ? "Report ready"
            : order.fulfillment_status === "in_progress" ? "In progress" : "Queued";
          return (
            <section key={order.id} aria-labelledby={headingId} className="rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id={headingId} className="break-all text-lg font-semibold">Order {order.id}</h2>
                <p className="rounded-md bg-sky-950 px-3 py-1 text-sm font-semibold text-sky-200">{status}</p>
              </div>
              <p className="mt-2 break-all text-sm text-slate-400">
                Workspace {order.organization_id} · Paid {dateFormat.format(new Date(order.paid_at))}
              </p>
              {delivery && !refundHold && order.fulfillment_status !== "delivered" && (
                <p className="mt-2 text-sm text-slate-300">
                  Estimated delivery · {delivery.dates} ET ({reportDeliveryEstimate})
                  {delivery.overdue && <strong className="block text-amber-200">Past estimate. Confirm timing with the customer.</strong>}
                </p>
              )}
              <h3 className="mt-4 text-sm font-semibold">Approved scope</h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-200">{order.approved_scope}</p>
              {workflowEnabled && !refundHold && order.fulfillment_status !== "delivered" && (
                <div className="mt-5 rounded-lg border border-slate-700 bg-slate-950 p-4 sm:p-5">
                  <h3 className="font-semibold">Sourcing workflow</h3>
                  {workflow && (
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div><dt className="font-semibold">Procurement Director</dt><dd className="text-slate-300">Sourcing plan recorded for {workflow.director.requiredProduct}.</dd></div>
                      <div><dt className="font-semibold">Supplier Research</dt><dd className="text-slate-300">{workflow.research.length} leads recorded.</dd></div>
                      <div><dt className="font-semibold">Supplier Risk</dt><dd className="text-slate-300">{workflow.risk.length} leads with qualification checks.</dd></div>
                      <div><dt className="font-semibold">Quality Control</dt><dd className="text-slate-300">
                        {workflow.quality.status === "awaiting_review" ? "Awaiting staff review."
                          : workflow.quality.status === "awaiting_evidence" ? "Verify a supplier source and add an evidence note."
                          : "No leads. Complete the search or review refund eligibility."}
                      </dd></div>
                    </dl>
                  )}
                  <form className="mt-4 grid gap-3" action={saveFulfillment.bind(null, order.id, "workflow", page)}>
                    {libraryEnabled && (
                      <>
                        <label htmlFor={`library-${order.id}`} className="text-sm font-semibold">Search KK’s supplier library</label>
                        <input id={`library-${order.id}`} name="libraryQuery" maxLength={120}
                          defaultValue={workflow?.director.libraryQuery} placeholder="golf cap"
                          className="rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm" />
                        <p className="text-sm text-slate-300">Matching saved sources feed the draft. Use product, capability, or country keywords and review each match against the brief.</p>
                      </>
                    )}
                    {searchEnabled && (
                      <>
                        <label htmlFor={`query-${order.id}`} className="text-sm font-semibold">Public supplier search query</label>
                        <input id={`query-${order.id}`} name="publicQuery" maxLength={300}
                          placeholder="performance golf cap OEM embroidery Vietnam Bangladesh"
                          className="rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm" />
                        <label className="flex items-start gap-2 text-sm text-slate-300">
                          <input type="checkbox" name="publicApproved" className="mt-1" />
                          This query can be shared with the search provider and contains no confidential details.
                        </label>
                      </>
                    )}
                    <label htmlFor={`sources-${order.id}`} className="text-sm font-semibold">Staff-verified supplier evidence</label>
                    <p className="text-sm text-slate-300">Use one line per source. Enter the supplier, HTTPS source URL, and verified observation separated by vertical bars.</p>
                    <textarea id={`sources-${order.id}`} name="sources" rows={4} maxLength={17_000} defaultValue={sourceRows}
                      className="w-full rounded-lg border border-slate-600 bg-slate-900 p-3 text-sm" />
                    <button className="justify-self-start rounded-lg border border-sky-500 px-4 py-2 text-sm font-semibold text-sky-200">
                      {workflow ? "Update workflow and replace draft" : "Run sourcing workflow"}
                    </button>
                  </form>
                </div>
              )}
              {!refundHold && !workflowEnabled && order.fulfillment_status === "queued" && (
                <form className="mt-5" action={saveFulfillment.bind(null, order.id, "start", page)}>
                  <button className="rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-200">{draftsEnabled ? "Start work and draft report" : "Start work"}</button>
                </form>
              )}
              {!refundHold && !workflowEnabled && draftsEnabled && order.fulfillment_status === "in_progress" && !draft && (
                <form className="mt-5" action={saveFulfillment.bind(null, order.id, "draft", page)}>
                  <button className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-sky-300 hover:border-sky-400">
                    Generate research draft
                  </button>
                </form>
              )}
              {!refundHold && order.fulfillment_status === "in_progress" && (!workflowEnabled || (workflow && workflow.quality.status !== "no_leads")) && (
                <form className="mt-5 grid gap-3" action={saveFulfillment.bind(null, order.id, "publish", page)}>
                  <label htmlFor={`report-${order.id}`} className="text-sm font-semibold">
                    {exact ? "Reviewed discovery report (JSON)" : draft ? "Review and edit the draft" : "Reviewed report"}
                  </label>
                  {draft && (
                    <p className="text-sm text-slate-300">
                      Verify the shortlist against the approved requirements and fill in the comparison before publishing. If additional research finds no viable options, hold publication for refund review.
                    </p>
                  )}
                  <textarea id={`report-${order.id}`} name="report" rows={12} required maxLength={60_000} defaultValue={draft ?? ""}
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-sm text-white" />
                  <p className="text-sm text-slate-300">{exact ? `Paste a kk-discovery-v1 packet with orderId ${order.id}. Review all eight pages privately before release.` : "Publishing makes this text available to the workspace owner."}</p>
                  {pref?.supplier_list && <label className="whitespace-pre-wrap break-words text-amber-200">Private · {pref.supplier_search}{"\n"}{pref.supplier_list}{"\n"}<input type="checkbox" required name="preferencesReviewed" /> I checked these names, aliases and domains.</label>}
                  {workflowEnabled && (
                    <>
                      <input type="hidden" name="workflowRunId" value={workflow?.runId} />
                      <label className="flex items-start gap-2 text-sm text-slate-300">
                        <input type="checkbox" name="reviewed" required className="mt-1" />
                        I checked the evidence, screened the shortlist against the approved requirements, and reviewed the report for publication.
                      </label>
                    </>
                  )}
                  <button className="justify-self-start rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-200">{exact ? "Preview PDF" : "Publish report"}</button>
                </form>
              )}
              {sandboxRefundEnabled && order.stripe_session_id?.startsWith("cs_test_") &&
                workflow?.quality.status === "no_leads" && !order.manual_refund_status && order.refund_status !== "succeeded" && (
                  <form action={reviewSandboxRefund.bind(null, order.id, page)} className="mt-5 grid gap-3 rounded-lg border border-slate-700 p-4">
                    <h3 className="font-semibold">Sandbox no-match refund</h3>
                    {!refundHold && (
                      <>
                        <input type="hidden" name="runId" value={workflow.runId} />
                        <label className="grid gap-2 text-sm">Why the agreed search found no viable options
                          <textarea name="reason" required maxLength={1000} className="rounded-lg border border-slate-600 bg-slate-950 p-2" />
                        </label>
                        <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmed" required /> I completed the search and approve a full sandbox refund.</label>
                      </>
                    )}
                    <button className="justify-self-start rounded-lg border border-sky-500 px-4 py-2 text-sm text-sky-200">
                      {order.refund_status ? "Check or reconcile sandbox refund" : "Approve sandbox refund"}
                    </button>
                  </form>
                )}
              {workflow?.quality?.status === "approved" && (
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                  <p className="text-emerald-300">Quality Control approved</p>
                  <Link href={`/portal/staff/orders/${order.id}/rfq`} className="font-semibold text-sky-300 hover:underline">Prepare RFQ</Link>
                </div>
              )}
              {order.report_delivered_at && (
                <p className="mt-4 text-sm text-slate-300">Delivered {dateFormat.format(new Date(order.report_delivered_at))}</p>
              )}
            </section>
          );
        })}
      </div>
      {(page > 1 || (orders?.data?.length ?? 0) > pageSize) && (
        <nav aria-label="Paid order pages" className="mt-6 flex gap-4 text-sm font-semibold text-sky-300">
          {page > 1 && <Link href={`/portal/staff?page=${page - 1}`}>Previous page</Link>}
          {(orders?.data?.length ?? 0) > pageSize && <Link href={`/portal/staff?page=${page + 1}`}>Next page</Link>}
        </nav>
      )}
    </>
  );
}
