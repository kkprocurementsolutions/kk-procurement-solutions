import { AssessmentTerms } from "@/app/portal/savings/terms";
import {
  savingsSandbox,
  savingsCheckoutEnabled,
} from "@/src/procurement/portal-config";
import { order } from "./orders";
import { ManualAssessment } from "./manual";
import { checkout, publishSample as publish } from "./actions";

function Draft({ children }: { children: string }) {
  return (
    <details className="my-3 text-sm text-slate-200">
      <summary className="cursor-pointer text-teal-300">
        Customer update draft · Unsent
      </summary>
      <p className="mt-2">
        {children} Sign in to your KK Procurement Solutions workspace and select
        Savings Assessment for details.
      </p>
    </details>
  );
}

export async function Delivery({
  id,
  org,
  staff = false,
}: {
  id: string;
  org: string;
  staff?: boolean;
}) {
  const sample = savingsSandbox();
  const current = await order(id);
  if (
    !sample &&
    (current.state === "disabled" ||
      ((current.state === "new" || current.state === "open") &&
        !savingsCheckoutEnabled()))
  )
    return (
      <p>Scope approved. Checkout is currently closed. No payment is due.</p>
    );
  if (current.state === "disabled")
    return <p>Checkout remains disabled in this sandbox.</p>;
  if (current.state === "unverified")
    return <p>Payment could not be verified. Refresh before continuing.</p>;
  if (current.state === "expired")
    return <p>Checkout expired. Contact KK for a new payment window.</p>;
  if (current.state === "refunded")
    return (
      <>
        <p>
          Full {sample ? "test " : ""}refund confirmed. We refunded $299.00.
          Download access has ended.
        </p>
        {staff && (
          <Draft>
            We refunded your full $299 payment. The assessment is no longer
            available for download.
          </Draft>
        )}
      </>
    );
  if (!("report" in current))
    return staff ? (
      <>
        <p>Awaiting {sample ? "test " : ""}payment</p>
        <Draft>
          We approved your assessment scope. Please review the scope note before
          making the one-time $299 payment.
        </Draft>
      </>
    ) : (
      <form action={checkout.bind(null, org, id)}>
        <AssessmentTerms sample={sample} />
        <button className="rounded bg-teal-700 p-3">
          Continue to $299 {sample ? "test " : ""}checkout
        </button>
      </form>
    );
  return (
    <div className="space-y-3">
      <p>
        {current.state === "partial"
          ? `Partial ${sample ? "test " : ""}refund confirmed. $${((current.refunded ?? 0) / 100).toFixed(2)} of $299.00 refunded. Download access is unchanged.`
          : sample
            ? "$299 test payment confirmed"
            : "$299 payment confirmed"}
      </p>
      {staff && current.state === "partial" && (
        <Draft>{`Your refunds total $${((current.refunded ?? 0) / 100).toFixed(2)} of $299.00. Your assessment access is unchanged.`}</Draft>
      )}
      {current.report ? (
        staff ? (
          <>
            <p>Assessment published</p>
            <Draft>
              Your Procurement Savings Assessment is ready. Download your
              private PDF and start with the highest-priority opportunity in the
              action plan.
            </Draft>
          </>
        ) : (
          <a
            className="underline text-teal-300"
            href={"/portal/workspace/" + org + "/savings/" + id}
          >
            Download private assessment PDF
          </a>
        )
      ) : staff && !sample ? (
        <ManualAssessment id={id} />
      ) : staff ? (
        <form className="grid gap-3" action={publish.bind(null, id)}>
          {current.state === "paid" && (
            <Draft>
              We received your $299 payment. We will review the agreed purchase
              records and post the assessment in your workspace.
            </Draft>
          )}
          <p>
            Include the review period, spend covered, price comparisons,
            assumptions, confidence, and a 90-day plan. Separate measured price
            gaps from estimates.
          </p>
          <label>
            Reviewed assessment for the customer
            <textarea
              className="w-full bg-slate-950 p-3"
              name="report"
              rows={8}
              required
              minLength={80}
              maxLength={15000}
            />
          </label>
          <label>
            <input type="checkbox" name="reviewed" required /> I checked the
            figures, assumptions, and recipient.
          </label>
          <button className="rounded bg-teal-700 p-3">
            Publish private assessment
          </button>
        </form>
      ) : (
        <p>
          Your assessment is in preparation. Return to this workspace for your
          private PDF.
        </p>
      )}
    </div>
  );
}
