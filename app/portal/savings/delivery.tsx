import { order } from "./orders";
import { checkout, publish } from "./actions";

export async function Delivery({
  id,
  org,
  staff = false,
}: {
  id: string;
  org: string;
  staff?: boolean;
}) {
  const current = await order(id);
  if (current.state === "disabled")
    return <p>Checkout remains disabled in this sandbox.</p>;
  if (current.state === "unverified")
    return <p>Payment could not be verified. Refresh before continuing.</p>;
  if (current.state === "expired")
    return <p>Test checkout expired. Start a fresh sandbox request.</p>;
  if (current.state === "refunded")
    return <p>Full test refund confirmed. Download access has ended.</p>;
  if (!("report" in current))
    return staff ? (
      <p>Awaiting test payment</p>
    ) : (
      <form action={checkout.bind(null, org, id)}>
        <button className="rounded bg-teal-700 p-3">
          Continue to $299 test checkout
        </button>
      </form>
    );
  return (
    <div className="space-y-3">
      <p>
        {current.state === "partial"
          ? "Partial test refund confirmed"
          : "$299 test payment confirmed"}
      </p>
      {current.report ? (
        staff ? (
          <p>Assessment published</p>
        ) : (
          <a
            className="underline text-teal-300"
            href={"/portal/workspace/" + org + "/savings/" + id}
          >
            Download private assessment PDF
          </a>
        )
      ) : staff ? (
        <form className="grid gap-3" action={publish.bind(null, id)}>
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
        <p>Your assessment is in preparation.</p>
      )}
    </div>
  );
}
