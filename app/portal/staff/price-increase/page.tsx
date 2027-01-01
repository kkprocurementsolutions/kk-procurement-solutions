import { database } from "@/src/price/server";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { readings } from "@/src/markets/server";
import { approve, publish } from "../../price-increase/actions";
import Analyzer from "./Analyzer";
import "./increase.css";
export const dynamic = "force-dynamic";
export default async function Review({
  searchParams,
}: {
  searchParams: Promise<{ blocked?: string }>;
}) {
  const db = database();
  const staff = await requireFulfillmentStaff();
  const { data, error } = await db
    .from("kk_price_test")
    .select("id,buyer,brief,approved_at,paid_at,published_at,refunded")
    .order("created_at", { ascending: false });
  if (error) throw Error("Test inbox unavailable");
  const series = await readings();
  return (
    <>
      {(await searchParams).blocked && (
        <p role="alert">
          Publication blocked. Verify payment and Stripe refund read access.
        </p>
      )}
      <h1 className="text-3xl font-bold">Price increase requests · Sandbox</h1>
      {!data.length && <p>No requests yet.</p>}
      {data.map((r) => (
        <section
          key={r.id}
          className="my-5 rounded-xl bg-slate-900 p-5 break-words"
        >
          <h2>
            {r.brief.part} · {r.id.slice(0, 8)} ·{" "}
            {r.paid_at
              ? "Paid (test)"
              : r.approved_at
                ? "Approved"
                : "Scope review"}
          </h2>
          <p>
            {r.brief.units} units at ${r.brief.price} · +{r.brief.increase}% ·
            Effective {r.brief.date || "unknown"}
          </p>
          <p>{r.brief.reason}</p>
          {!r.approved_at && r.buyer !== staff.id && (
            <form action={approve.bind(null, r.id)}>
              <button className="rounded bg-teal-700 p-3">
                Approve scope · Enable test checkout
              </button>
            </form>
          )}
          {r.published_at && <p>Private PDF published</p>}
          {r.refunded > 0 && <p>Refunded ${(r.refunded / 100).toFixed(2)}</p>}
          {r.paid_at && !r.published_at && r.refunded < 14900 && (
            <details>
              <summary>Prepare report</summary>
              <Analyzer
                brief={r.brief}
                publishAction={publish.bind(null, r.id)}
                series={series}
                date={new Date().toISOString().slice(0, 10)}
              />
            </details>
          )}
        </section>
      ))}
    </>
  );
}
