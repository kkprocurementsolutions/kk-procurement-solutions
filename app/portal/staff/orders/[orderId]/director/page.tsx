import Link from "next/link";
import { assess, stage } from "@/src/procurement/director";
import {
  intakeFields,
  missingSubmissionFields,
} from "@/src/procurement/intake";
import { saveProject } from "./actions";
import { project } from "./project";

const panel = "rounded-xl border border-slate-700 bg-slate-900 p-5 space-y-3";
const button = "rounded-lg bg-sky-300 px-4 py-2 font-semibold text-slate-950";
const field =
  "mt-1 block w-full rounded-md border border-slate-600 bg-slate-950 p-2";
const messages: Record<string, string> = {
  saved: "Project saved.",
  stale: "The order changed. Review the current version before trying again.",
  invalid:
    "Check the required fields, approval, and current task. Enter time or cost above zero.",
  provider:
    "AI assessment unavailable. Continue with the rules-based plan or retry later.",
  error: "Could not save this update. Refresh and check the current order.",
};

export default async function DirectorPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ result?: string; page?: string }>;
}) {
  const { orderId } = await params;
  const { result, page } = await searchParams;
  const { order, plan, brief, workflow } = await project(orderId);
  const done = order.fulfillment_status === "delivered";
  const status = stage(plan, workflow, done);
  const draft = plan ?? assess(brief, "", "");
  const save = saveProject.bind(
    null,
    orderId,
    plan?.revision ?? 0,
    workflow?.runId ?? "",
    Number(page) || 1,
  );
  const back =
    "/portal/staff?page=" + (Number(page) || 1) + "#order-" + orderId;
  const deadline = new Date(Date.parse(order.paid_at) + 10 * 86400000);
  const rows = [
    [
      "Procurement Director",
      "Resolve gaps and approve the search plan",
      plan?.approval ? "Approved" : status,
    ],
    [
      "Supplier Research",
      "Build a dated shortlist with factory evidence",
      workflow
        ? workflow.research.length + " leads"
        : plan?.approval
          ? "Ready"
          : "Waiting",
    ],
    [
      "Supplier Risk",
      "Record factory fit, limitations, and open questions",
      plan?.review?.runId && plan.review.runId === workflow?.runId
        ? "Reviewed"
        : workflow
          ? status
          : "Waiting",
    ],
    [
      "Quality Control",
      "Check claims and citations before staff publication",
      done ? "Delivered" : status === "Quality review" ? "Ready" : "Waiting",
    ],
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-5 text-slate-100">
      <Link href={back} className="text-sky-300">
        ← Staff fulfillment
      </Link>
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-300">
          Director · Sandbox only
        </p>
        <h1 className="text-3xl font-semibold">{brief.product_name}</h1>
        <p>{order.approved_scope}</p>
        <p className="text-sm text-slate-300">
          {status} · Day 10 target {deadline.toISOString().slice(0, 10)} UTC ·{" "}
          {draft.entries.reduce((s, e) => s + e.minutes, 0)} min · USD{" "}
          {(draft.entries.reduce((s, e) => s + e.cents, 0) / 100).toFixed(2)}
        </p>
      </header>
      {result && Object.hasOwn(messages, result) && (
        <p role="status" className="text-amber-200">
          {messages[result]}
        </p>
      )}
      <section className={panel}>
        <h2 className="text-xl font-semibold">Sourcing plan</h2>
        <p>{draft.strategy}</p>
        <details>
          <summary>Submitted requirements</summary>
          {intakeFields
            .filter((f) => brief[f.name])
            .map((f) => (
              <p key={f.name} className="my-2 break-words">
                <strong>{f.label}</strong> · {brief[f.name]}
              </p>
            ))}
        </details>
        {draft.questions.length > 0 && (
          <ul className="list-disc pl-5 text-amber-200">
            {draft.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}
        {plan?.suggestion && (
          <p className="whitespace-pre-wrap break-words">
            <strong>AI suggestions · verify manually</strong>
            {"\n"}
            {plan.suggestion}
          </p>
        )}
        {plan?.approval && (
          <p className="text-teal-200">
            Approved {plan.approval.at.slice(0, 10)} ·{" "}
            {plan.approval.resolution}
          </p>
        )}
        {!plan && !workflow && !done && (
          <form action={save}>
            <button className={button} name="intent" value="create">
              Save plan for review
            </button>
          </form>
        )}
        {plan && !plan.approval && !done && (
          <>
            {!plan.suggestion &&
              process.env.KK_DIRECTOR_OPENAI_KEY &&
              process.env.KK_DIRECTOR_MODEL && (
                <details>
                  <summary>Optional AI assessment</summary>
                  <form action={save} className="mt-3 grid gap-3">
                    <label>
                      Synthetic product summary
                      <textarea
                        name="synopsis"
                        required
                        maxLength={800}
                        className={field}
                      />
                    </label>
                    <label>
                      <input type="checkbox" name="confirmed" required /> Send
                      only this fictional summary to OpenAI. It contains no
                      private data.
                    </label>
                    <button name="intent" value="advise" className={button}>
                      Request suggestions
                    </button>
                  </form>
                </details>
              )}
            {missingSubmissionFields(brief).length ? (
              <p>Core fields missing. Correct the intake before proceeding.</p>
            ) : (
              <form action={save} className="grid gap-3">
                <label>
                  Clarifications and search instructions
                  <textarea
                    name="note"
                    required={!!draft.questions.length}
                    minLength={10}
                    maxLength={1200}
                    className={field}
                  />
                </label>
                <label>
                  <input type="checkbox" name="confirmed" required /> I verified
                  the scope and resolved each open question. Discovery only,
                  without outreach.
                </label>
                <button className={button} name="intent" value="approve">
                  Approve research plan
                </button>
              </form>
            )}
          </>
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold">Assignments</h2>
        {rows.map(([name, task, state]) => (
          <div
            key={name}
            className="flex flex-wrap justify-between gap-2 border-t border-slate-700 pt-3"
          >
            <div>
              <strong>{name}</strong>
              <p className="text-sm text-slate-300">{task}</p>
            </div>
            <span className="text-sky-200">{state}</span>
          </div>
        ))}
        {plan?.approval && !done && (
          <Link href={back} className="block text-sky-300">
            Open research and publication controls →
          </Link>
        )}
        {workflow?.research.map((lead) => (
          <p key={lead.citation} className="break-words">
            {lead.name} · {lead.observation} · {lead.url}
          </p>
        ))}
        {plan?.review && plan.review.runId === workflow?.runId && (
          <p>Risk review · {plan.review.findings}</p>
        )}
        {status === "Supplier risk" && (
          <form action={save} className="grid gap-3">
            <label>
              Evidence findings by supplier and unresolved risks
              <textarea
                name="note"
                required
                minLength={10}
                maxLength={1200}
                className={field}
              />
            </label>
            <label>
              <input type="checkbox" required name="confirmed" /> I checked
              identity, factory location, capacity, and evidence gaps for this
              run.
            </label>
            <button name="intent" value="review" className={button}>
              Send to quality review
            </button>
          </form>
        )}
      </section>
      {plan && (
        <section className={panel}>
          <h2 className="text-xl font-semibold">Work log</h2>
          {plan.entries.map((e, i) => (
            <p key={i}>
              {e.at.slice(0, 10)} · {e.minutes} min · USD{" "}
              {(e.cents / 100).toFixed(2)} · {e.note}
            </p>
          ))}
          {!done && plan.entries.length < 100 && (
            <form action={save} className="grid gap-3 sm:grid-cols-2">
              <label>
                Staff minutes
                <input
                  className={field}
                  type="number"
                  name="minutes"
                  min={0}
                  max={1440}
                  required
                  defaultValue={0}
                />
              </label>
              <label>
                Research expense (USD)
                <input
                  className={field}
                  type="number"
                  name="cost"
                  min={0}
                  max={99999.99}
                  step="0.01"
                  required
                  defaultValue="0.00"
                />
              </label>
              <label className="sm:col-span-2">
                Activity
                <input className={field} name="note" required maxLength={240} />
              </label>
              <button name="intent" value="log" className={button}>
                Log work
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
