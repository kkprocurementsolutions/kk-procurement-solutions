import { startTestCheckout } from "@/app/portal/checkout-actions";
import { reportPriceLabel } from "@/src/procurement/report-pricing";
import type { requirePortalUser } from "@/src/procurement/portal-session";
import { findReportOrder, testCheckoutConfig } from "@/src/procurement/stripe-checkout";
import { TestCheckoutForm } from "./forms";

export async function ReportCheckout({ client, organizationId, draftId, returned }: {
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"];
  organizationId: string;
  draftId: string;
  returned: boolean;
}) {
  if (!testCheckoutConfig()) return null;
  const { data: order, error } = await findReportOrder(client, organizationId, draftId);

  return (
    <section aria-labelledby="report-checkout" className="mt-7 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
      <h2 id="report-checkout" className="text-lg font-semibold">Supplier Discovery Report</h2>
      {error && <p role="alert" className="mt-2 text-sm text-amber-200">Checkout status couldn’t be loaded. Refresh to try again.</p>}
      {!order && !error && <p className="mt-2 text-sm text-slate-300">Your request is awaiting scope approval. Checkout opens after review.</p>}
      {order && (
        <>
          <p className="mt-2 text-sm text-slate-300">{reportPriceLabel} one-time · Stripe sandbox</p>
          <h3 className="mt-4 text-sm font-semibold">Approved scope</h3>
          <p className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-300">{order.approved_scope}</p>
          {order.paid_at ? (
            <p role="status" className="mt-4 text-sm font-semibold text-emerald-300">Test payment confirmed</p>
          ) : (
            <>
              {returned && <p role="status" className="mt-4 text-sm text-sky-300">Waiting for Stripe to confirm payment. Refresh to check again.</p>}
              <TestCheckoutForm start={startTestCheckout.bind(null, organizationId, draftId)} />
            </>
          )}
        </>
      )}
    </section>
  );
}
