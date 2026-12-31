import { database } from "@/src/price/server";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { readings } from "@/src/markets/server";
import { approve } from "../../price-increase/actions";
import Analyzer from "./Analyzer";
import "./increase.css";
export const dynamic = "force-dynamic";
export default async function Review() {
  const db = database();
  const staff = await requireFulfillmentStaff();
  const { data, error } = await db
    .from("kk_price_test")
    .select("id,buyer,brief,approved_at,paid_at")
    .order("created_at", { ascending: false });
  if (error) throw Error("Test inbox unavailable");
  const series = await readings();
  return (
    <>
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
          {r.paid_at && (
            <details>
              <summary>Prepare report</summary>
              <Analyzer
                brief={r.brief}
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
