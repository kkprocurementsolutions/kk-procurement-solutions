import Link from "next/link";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { intakeFields } from "@/src/procurement/intake";
import { reportCheckoutConfig } from "@/src/procurement/stripe-checkout";
import { Conversation, type Message } from "@/components/portal/intake-review";
import { DecisionForm } from "@/components/portal/decision-form";
import {
  checkoutExpired, checkoutWindowMs,
  reportPriceLabel,
} from "@/src/procurement/report-pricing";

export default async function Intake({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tab?: string }>;
}) {
  await requireFulfillmentStaff();
  const { page, tab } = await searchParams;
  const pending = tab === "payment";
  const offset = /^[1-9]\d{0,4}$/.test(page ?? "")
    ? (Number(page) - 1) * 20
    : 0;
  const db = portalServerDatabase();
  const query = db?.from("staff_intake_queue").select("*");
  const result =
    query &&
    (await (
      pending
        ? query.not("approved_at", "is", null)
        : query.is("approved_at", null)
    )
      .order("created_at", { ascending: true })
      .order("id")
      .range(offset, offset + 20));
  const enabled = !!reportCheckoutConfig(
    process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true",
  );
  const base = "/portal/staff/intake";
  const url = base + "?tab=" + (pending ? "payment" : "review") + "&page=";
  return (
    <>
      <Link className="text-sky-300" href="/portal/staff">
        ← Paid fulfillment
      </Link>
      <h1 className="mt-5 text-4xl font-bold">Intake review</h1>
      <p className="mt-3 text-slate-300">
        Review submitted briefs and agree the scope before payment. Oldest
        requests appear first.
      </p>
      {!enabled && (
        <p
          role="status"
          className="mt-4 rounded-lg border border-amber-900 p-3 text-sm text-amber-200"
        >
          Checkout is unavailable. Approval still starts the 20-hour window.
          Defer customer approvals until checkout opens.
        </p>
      )}
      <nav className="my-6 flex gap-5 font-semibold text-sky-300">
        <Link
          aria-current={!pending ? "page" : undefined}
          className="aria-[current=page]:underline"
          href={base}
        >
          Under review
        </Link>
        <Link
          aria-current={pending ? "page" : undefined}
          className="aria-[current=page]:underline"
          href={base + "?tab=payment"}
        >
          Awaiting payment
        </Link>
      </nav>
      {!result?.data ? (
        <p role="alert">
          The queue couldn’t load. Check the intake migration and server
          connection.
        </p>
      ) : !result.data.length ? (
        <p>No requests on this page.</p>
      ) : (
        result.data.slice(0, 20).map((row) => {
          const messages: Message[] = row.messages;
          const last = messages.at(-1);
          const waiting = last?.kind === "question";
          const expires = Date.parse(row.approved_at) + checkoutWindowMs;
          const status = pending
            ? row.has_session
              ? "Checkout started"
              : checkoutExpired(expires)
                ? "Window expired"
                : "Awaiting payment"
            : waiting
              ? "Waiting for customer"
              : last
                ? "Reply received"
                : "Needs review";
          return (
            <article
              key={row.id}
              className="mb-5 rounded-xl border border-slate-700 bg-slate-900 p-6"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <span className="break-all text-sm text-slate-300">
                  {row.workspace} ·{" "}
                  {new Date(row.created_at).toLocaleDateString("en-US", {
                    timeZone: "America/New_York",
                  })}
                </span>
                <span className="text-sm font-semibold text-sky-200">
                  {status}
                </span>
              </div>
              <h2 className="mt-2 break-words text-xl font-semibold">
                {row.details.product_name}
              </h2>
              <p className="mt-2 break-all text-xs text-slate-400">
                Request {row.request_id}
              </p>
              <details className="mt-4">
                <summary className="cursor-pointer text-sky-300">
                  Submitted brief
                </summary>
                <dl>
                  {intakeFields.map(
                    ({ name, label }) =>
                      row.details[name] && (
                        <div key={name} className="mt-3 text-sm">
                          <dt className="text-slate-400">{label}</dt>
                          <dd className="whitespace-pre-wrap break-words">
                            {row.details[name]}
                          </dd>
                        </div>
                      ),
                  )}
                </dl>
              </details>
              <Conversation messages={messages} />
              {pending ? (
                <>
                  <h3 className="mt-5 font-semibold">
                    Approved scope · {reportPriceLabel}
                  </h3>
                  <p className="whitespace-pre-wrap break-words">
                    {row.approved_scope}
                  </p>
                  {!row.has_session && (
                    <p className="mt-2 text-xs text-slate-300">
                      Initial checkout deadline:{" "}
                      {new Date(expires).toUTCString()}
                    </p>
                  )}
                </>
              ) : (
                !waiting && (
                  <div
                    className="mt-5 grid gap-3 border-t border-slate-700 pt-4"
                    key={last?.revision ?? 0}
                  >
                    {(["question", "approve"] as const).map((decision) => (
                      <details key={decision}>
                        <summary className="cursor-pointer font-semibold text-sky-300">
                          {decision === "question"
                            ? "Request clarification"
                            : "Approve scope"}
                        </summary>
                        <DecisionForm
                          project={row.id}
                          revision={last?.revision ?? 0}
                          decision={decision}
                        />
                      </details>
                    ))}
                  </div>
                )
              )}
            </article>
          );
        })
      )}
      <div className="flex gap-5 text-sky-300">
        {offset > 0 && <Link href={url + offset / 20}>Previous</Link>}
        {(result?.data?.length ?? 0) > 20 && (
          <Link href={url + (offset / 20 + 2)}>Next</Link>
        )}
      </div>
    </>
  );
}
