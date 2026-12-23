import { reportDeliveryEstimate, reportWindow } from "@/src/procurement/report-delivery";
import { startReportCheckout } from "@/app/portal/checkout-actions";
import { ReviewStatus } from "./intake-review";
import { checkoutExpired, checkoutDeadline, reportPriceLabel } from "@/src/procurement/report-pricing";
import type { requirePortalUser } from "@/src/procurement/portal-session";
import { findReportOrder, reportCheckoutConfig } from "@/src/procurement/stripe-checkout";
import { findReportFulfillment } from "@/src/procurement/report-fulfillment";
import { ReportCheckoutForm } from "./forms";

export async function ReportCheckout({ client, organizationId, draftId, returned }: {
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"];
  organizationId: string;
  draftId: string;
  returned: boolean;
}) {
  const { data: order, error, projectId } = await findReportOrder(client, organizationId, draftId);

  const live = order?.stripe_session_id ? order.stripe_session_id.startsWith("cs_live_")
    : process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true";
  const checkoutEnabled = Boolean(reportCheckoutConfig(live));

  const history = !order && projectId && !error
    ? await client.from("intake_messages").select("revision,kind,body").eq("project_id", projectId).order("revision")
    : null;
  const delivery = order && reportWindow(order.approved_at);
  const expired = order && checkoutExpired(Date.parse(order.checkout_until));

  return (
    <section aria-labelledby="report-checkout" className="mt-7 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
      <h2 id="report-checkout" className="text-lg font-semibold">Supplier Discovery Report</h2>
      {(error || !projectId || history?.error) && <p role="alert" className="mt-2 text-sm text-amber-200">Checkout status couldn’t be loaded. Refresh to try again.</p>}
      {!order && projectId && history?.data && <ReviewStatus project={projectId} messages={history.data} />}
      {order && (
        <>
          <p className="mt-2 text-sm text-slate-300">{reportPriceLabel} one-time{live || (!checkoutEnabled && !order.stripe_session_id) ? "" : " · Stripe sandbox"}</p>
          <p className="mt-2 text-sm text-slate-300">Estimated delivery is {reportDeliveryEstimate}. Research begins once payment is confirmed.</p>
          {!order.paid_at && delivery?.overdue && (
            <p className="mt-2 text-sm text-amber-200">The original estimate has passed. Please confirm a revised delivery date with us before paying.</p>
          )}
          <h3 className="mt-4 text-sm font-semibold">Approved scope</h3>
          <p className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-300">{order.approved_scope}</p>
          {!order.paid_at && <p className="mt-3 text-sm text-sky-200">
            {expired ? "Checkout window ended" : "Start checkout by"}{" "}
            <time dateTime={order.checkout_until}>{checkoutDeadline(order.checkout_until)}</time>.
            {" "}If you already paid, wait for confirmation before taking further action.
          </p>}
          {order.paid_at ? (
            <>
              <p role="status" className="mt-4 text-sm font-semibold text-emerald-300">{live ? "Payment confirmed" : "Test payment confirmed"}</p>
              <ReportFulfillment
                client={client}
                orderId={order.id}
                downloadUrl={`/portal/workspace/${organizationId}/draft/${draftId}/report`}
              />
            </>
          ) : expired || !checkoutEnabled ? (
            <p role="status" className="mt-4 text-sm text-sky-200">{expired ? "The checkout window has expired. Contact KK to review your scope." : "Scope approved. Checkout is currently unavailable. No payment has been confirmed."}</p>
          ) : (
            <>
              {returned && <p role="status" className="mt-4 text-sm text-sky-300">Waiting for Stripe to confirm payment. Refresh to check again.</p>}
              <ReportCheckoutForm live={live} start={startReportCheckout.bind(null, organizationId, draftId)} />
            </>
          )}
        </>
      )}
    </section>
  );
}

async function ReportFulfillment({ client, orderId, downloadUrl }: {
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"];
  orderId: string;
  downloadUrl: string;
}) {
  const { data, error } = await findReportFulfillment(client, orderId);

  if (error || !data) {
    return <p className="mt-3 text-sm text-amber-200">Report progress couldn’t be loaded. Refresh to try again.</p>;
  }

  if (data.refund_status) {
    const completed = data.refund_status === "succeeded";
    return (
      <div role="status" className="mt-6 border-t border-slate-700 pt-5">
        <h3 className="font-semibold">{completed ? "Sandbox refund confirmed" : "Sandbox refund under review"}</h3>
        <p className="mt-2 text-sm text-slate-300">
          {completed
            ? `Stripe confirmed the full ${reportPriceLabel} test refund. The search found no viable suppliers for the agreed requirements.`
            : "Our team is checking the refund status with Stripe. Refresh this page for confirmation."}
        </p>
      </div>
    );
  }

  const refundStatus = data.manual_refund_status;
  const refundedAmount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
    .format(data.manual_refund_cents / 100);
  if (refundStatus === "succeeded" || refundStatus === "pending") {
    return (
      <div role="status" className="mt-6 border-t border-slate-700 pt-5">
        <h3 className="font-semibold">{refundStatus === "succeeded" ? "Refund confirmed" : "Refund pending"}</h3>
        <p className="mt-2 text-sm text-slate-300">
          {refundStatus === "succeeded"
            ? `Stripe confirmed your full ${refundedAmount} refund to the original payment method.`
            : "Stripe is processing your refund. Refresh this page for confirmation."}
        </p>
      </div>
    );
  }

  const stages = [
    { value: "queued", label: "Queued", description: "Your paid order is queued for sourcing research." },
    { value: "in_progress", label: "In progress", description: "The sourcing team is preparing your report." },
    { value: "delivered", label: "Report ready", description: "Your report is available below." },
  ];
  const current = stages.findIndex((stage) => stage.value === data.fulfillment_status);

  return (
    <div className="mt-6 border-t border-slate-700 pt-5">
      {refundStatus === "partial" && <p role="status" className="mb-3 text-sm text-slate-300">Stripe confirmed a partial refund of {refundedAmount}.</p>}
      <h3 className="text-base font-semibold">Report progress</h3>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3" aria-label="Fulfillment stages">
        {stages.map((stage, index) => (
          <li
            key={stage.value}
            aria-current={index === current ? "step" : undefined}
            className={index <= current
              ? "rounded-lg border border-sky-700 bg-sky-950 px-3 py-2 text-sm text-sky-100"
              : "rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300"}
          >
            {stage.label}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-slate-300">{stages[current]?.description}</p>
      {data.fulfillment_status === "delivered" && data.report_text && data.report_delivered_at && (
        <article aria-labelledby="delivered-report" className="mt-5 rounded-lg border border-slate-700 bg-slate-950 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 id="delivered-report" className="text-base font-semibold">Your Supplier Discovery Report</h4>
            <a
              href={downloadUrl}
              className="text-sm font-semibold text-sky-300 underline underline-offset-4"
            >
              Download PDF report
            </a>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Delivered <time dateTime={data.report_delivered_at}>{new Intl.DateTimeFormat("en-US", {
              dateStyle: "medium",
              timeZone: "America/New_York",
            }).format(new Date(data.report_delivered_at))}</time>
          </p>
          <div className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200">
            {data.report_text}
          </div>
        </article>
      )}
    </div>
  );
}
