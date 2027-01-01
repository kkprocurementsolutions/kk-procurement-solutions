import { owner } from "@/src/price/server";
import { Form } from "@/src/price/Form";
import { submit, checkout, refreshPayment } from "./actions";
import Link from "next/link";
import "@/src/price/style.css";
const messages: Record<string, string> = {
  hold: "Payment verification pending. Try again later.",
  saved: "Submitted. Checkout opens after staff approval.",
  invalid: "Check the request details and try again.",
  error: "Could not save. Please try again.",
  returned: "Back from Stripe. Review the payment status below.",
  canceled: "Checkout canceled. You can resume below.",
  offline: "Stripe test credentials are not configured.",
  check:
    "Unable to open checkout. Refresh to check payment status before retrying.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { db, user, orgs } = await owner();
  if (!orgs.length)
    return (
      <Link href="/portal/workspace">
        Create a workspace before submitting a request →
      </Link>
    );
  const { data, error } = await db
    .from("kk_price_test")
    .select("id,brief,approved_at,paid_at,session_id,published_at,refunded")
    .eq("buyer", user.id)
    .in(
      "org",
      orgs.map((o) => o.id),
    )
    .order("created_at", { ascending: false });
  if (error) throw Error("Test requests unavailable");
  const result = (await searchParams).result;
  return (
    <>
      <div className="price149">
        <div>
          {result &&
            (result !== "returned" ||
              data.some((r) => r.session_id && !r.paid_at)) &&
            Object.hasOwn(messages, result) && (
              <p role="status">{messages[result]}</p>
            )}
          {data.map((r) => (
            <section key={r.id}>
              <small>SANDBOX · {r.id.slice(0, 8)}</small>
              <h2>
                {r.brief.part} · {r.brief.increase}%
              </h2>
              <p>
                {r.paid_at
                  ? r.refunded === 14900
                    ? "Full test refund confirmed · $149. Downloads closed."
                    : r.published_at
                      ? "Your private report is ready."
                      : "Test payment confirmed · $149 · Awaiting analysis"
                  : r.approved_at
                    ? "Scope approved"
                    : "Checkout opens after scope review"}
              </p>
              {r.refunded > 0 && r.refunded < 14900 && (
                <p>
                  Partial test refund · ${(r.refunded / 100).toFixed(2)}. Report
                  access retained.
                </p>
              )}
              {r.published_at && r.refunded < 14900 && (
                <a href={"/portal/price-increase/" + r.id + "/report"} download>
                  Download private PDF
                </a>
              )}
              {r.paid_at && r.refunded < 14900 && (
                <form action={refreshPayment.bind(null, r.id)}>
                  <button>Check refund status</button>
                </form>
              )}
              {r.approved_at && !r.paid_at && (
                <form action={checkout.bind(null, r.id)}>
                  <button>
                    {r.session_id
                      ? "Check payment or resume checkout · $149"
                      : "Stripe test checkout · $149"}
                  </button>
                </form>
              )}
            </section>
          ))}
        </div>
      </div>
      <Form orgs={orgs} action={submit} />
    </>
  );
}
