import { reportDeliveryEstimate, reportWindow } from "@/src/procurement/report-delivery";
import { reopenWindow } from "./reopen";
import { emailEnabled, sandboxMailEnabled, retryCutoff } from "@/src/procurement/intake-email";
import { notifyIntake } from "@/src/procurement/intake-mailer";
import { revalidatePath } from "next/cache";

import Link from "next/link";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { isUuid, intakeFields } from "@/src/procurement/intake";
import { reportCheckoutConfig } from "@/src/procurement/stripe-checkout";
import { Conversation, type Message } from "@/components/portal/intake-review";
import { DecisionForm } from "@/components/portal/decision-form";
import {
  checkoutExpired,
  checkoutDeadline,
  reportPriceLabel,
} from "@/src/procurement/report-pricing";

async function retryEmail(id: string) {
  "use server";
  await requireFulfillmentStaff(true);
  await notifyIntake(id);
  revalidatePath("/portal/staff/intake");
}

export default async function Intake({
  searchParams,
}: {
  searchParams: Promise<{ request?: string; page?: string; tab?: string; renew?: string }>;
}) {
  const { page, tab, renew, request } = await searchParams;
  const focus = typeof request==="string" && isUuid(request) ? request : "";
  await requireFulfillmentStaff(false,focus?"intake."+focus:"");
  const pending = tab === "payment";
  const offset = focus ? 0 : /^[1-9]\d{0,4}$/.test(page ?? "")
    ? (Number(page) - 1) * 20
    : 0;
  const db = portalServerDatabase();
  const query = db?.from("staff_intake_queue").select("*");
  if(focus) query?.eq("id",focus);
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
  const mail =
    !pending && db && (emailEnabled(process.env) || sandboxMailEnabled(process.env)) && result?.data?.length
      ? await db
          .from("intake_email_queue")
          .select("project_id,queued_at")
          .in(
            "project_id",
            result.data.map((row) => row.id),
          )
          .is("accepted_at", null)
      : null;
  const config = reportCheckoutConfig(
    process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true",
  );
  const enabled = !!config;
  const base = "/portal/staff/intake";
  const url = base + "?tab=" + (pending ? "payment" : "review") + "&page=";
  return (
    <>
      <Link className="text-sky-300" href="/portal/staff">
        ← Paid fulfillment
      </Link>
      <h1 className="mt-5 text-4xl font-bold">Intake review</h1><p className="my-4 rounded border border-teal-700 p-4">Manual fulfillment · For the first 10 paid orders across both products, record the owner, approved scope, payment, due date and PDF review in the launch log. Release only after checking the recipient and matching payment. Continue manual review until a separate decision.</p>
      <p className="mt-3 text-slate-300">
        Review submitted briefs and agree the scope before payment. Oldest
        requests appear first.
      </p>
      {renew && (
        <p role="status" className="mt-4 text-amber-200">
          {renew === "done"
            ? "Checkout reopened for seven days. Notify the customer manually."
            : renew === "check"
              ? "Could not verify an expired, unpaid session. Check Stripe before retrying."
              : "Window unchanged. Refresh and check the order and checkout settings."}
        </p>
      )}
      {!enabled && (
        <p
          role="status"
          className="mt-4 rounded-lg border border-amber-900 p-3 text-sm text-amber-200"
        >
          Checkout is unavailable. Approval still starts the seven-day window.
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
        <p>{focus?"This request is no longer awaiting scope review. Check the payment queue or paid fulfillment.":"No requests on this page."}</p>
      ) : (
        result.data.slice(0, 20).map((row) => {
          const messages: Message[] = row.messages;
          const unsent = mail?.data?.find((item) => item.project_id === row.id);
          const last = messages.at(-1);
          const waiting = last?.kind === "question";
          const delivery = pending ? reportWindow(row.approved_at) : null;
          const expired =
            pending && checkoutExpired(Date.parse(row.checkout_until));
          const live = row.stripe_session_id
            ? row.stripe_session_id.startsWith("cs_live_")
            : process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED === "true";
          const checkout = row.stripe_session_id
            ? reportCheckoutConfig(live)
            : config;
          const status = pending
            ? expired
              ? "Window expired"
              : row.has_session
                ? "Checkout started"
                : "Awaiting payment"
            : waiting
              ? "Waiting for customer"
              : last
                ? "Reply received"
                : "Needs review";
          return (
            <article
              key={row.id}
              id={"project-" + row.id}
              className="mb-5 rounded-xl border border-slate-700 bg-slate-900 p-6"
            >
              {mail?.error && (
                <p>Email status unavailable. Review this request here.</p>
              )}
              {unsent &&
                (Date.parse(unsent.queued_at) >= retryCutoff() ? (
                  <form action={retryEmail.bind(null, row.id)}>
                    <button className="underline text-amber-200">
                      Retry pending intake email
                    </button>
                  </form>
                ) : (
                  <p>
                    Check the inbox manually. The safe email retry window has
                    closed.
                  </p>
                ))}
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
                  <p className="mt-2 text-sm text-slate-300">
                    Estimated delivery is {reportDeliveryEstimate}. {delivery?.dates}
                    {delivery?.overdue && <strong className="block text-amber-200">Past estimate. Agree on a revised date before requesting payment.</strong>}
                    <br />
                    Start checkout by {checkoutDeadline(row.checkout_until)}
                  </p>
                  {checkout && expired && (
                    <form
                      action={reopenWindow.bind(
                        null,
                        row.order_id,
                        row.checkout_until,
                      )}
                      className="mt-4 grid justify-items-start gap-3"
                    >
                      <label>
                        <input
                          type="checkbox"
                          name="reviewed"
                          value="yes"
                          required
                        />{" "}
                        I reviewed this scope with the customer and confirmed it
                        is unchanged.
                      </label>
                      <button className="rounded-lg bg-sky-300 px-4 py-2 font-semibold text-slate-950">
                        Reopen checkout for seven days
                      </button>
                      <p className="text-sm">
                        No charge or email will be sent.
                      </p>
                    </form>
                  )}
                  {checkout && !expired && (
                    <label className="mt-4 block text-sm">
                      Payment message · copy and send manually after checking
                      the recipient
                      <textarea
                        readOnly
                        rows={6}
                        className="mt-2 w-full rounded-lg bg-slate-950 p-3"
                        value={`${!live ? "[SANDBOX — DO NOT SEND] " : ""}Your Supplier Discovery Report scope is approved. Sign in to review the scope and start checkout for the one-time ${reportPriceLabel} USD fee by ${checkoutDeadline(row.checkout_until)}. ${delivery?.overdue ? "The original delivery estimate has passed. Please confirm a revised delivery date with us before paying." : `Estimated delivery is ${reportDeliveryEstimate}. Please pay promptly so we can start research.`} If you already paid, please wait for confirmation. If the window expires, reply to request a review.

${checkout.origin}/portal/workspace/${row.organization_id}/draft/${row.request_id}/review`}
                      />
                    </label>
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
