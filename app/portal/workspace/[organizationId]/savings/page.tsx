import { Delivery } from "@/app/portal/savings/delivery";
import Link from "next/link";
import { AssessmentTerms } from "@/app/portal/savings/terms";
import { owner, intakeTable } from "@/app/portal/savings/access";
import { SavingsForm } from "@/app/portal/savings/form";
import { Summary } from "@/app/portal/savings/summary";
import { submit } from "@/app/portal/savings/actions";
import {
  submissionEnabled,
  savingsCheckoutEnabled,
} from "@/src/procurement/portal-config";
import { stages, type Stage } from "@/src/procurement/savings";
// Native form posts need an Origin even before hydration. Keep external referrers private.
export const metadata = { referrer: "same-origin" } as const;

export default async function Savings({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<{
    checkoutError?: string;
    checkout?: string;
    edit?: string;
    error?: string;
  }>;
}) {
  const { organizationId: org } = await params;
  const { name, client } = await owner(org);
  const table = intakeTable();
  const sample = table === "savings_assessments";
  const query = await searchParams;
  const { data, error } = await client
    .from(table)
    .select("id,status,brief,revision,feedback")
    .eq("organization_id", org)
    .order("updated_at", { ascending: false });
  if (error) throw Error("Cannot load assessments.");
  const current = data.find((a) => a.status !== "approved");
  return (
    <section className="mx-auto max-w-3xl">
      <Link href={"/portal/workspace/" + org} className="text-sky-300">
        ← {name}
      </Link>
      <h1 className="my-4 text-3xl font-bold">
        Procurement Savings Assessment
      </h1>
      <p>
        $299 one time ·{" "}
        {sample
          ? "Sandbox · No live payments"
          : savingsCheckoutEnabled()
            ? "Scope review before checkout"
            : "Scope review only · Checkout closed"}
      </p>
      {!sample && <AssessmentTerms sample={false} />}
      {query.checkout === "cancel" && (
        <p role="status">
          You left checkout. Check the payment status below before trying again.
        </p>
      )}
      {query.checkoutError && (
        <p role="alert">
          Checkout unavailable. Check scope approval or contact KK.
        </p>
      )}
      {query.error && (
        <p role="alert">
          Unable to submit. Check the latest draft and confirm before
          submitting.
        </p>
      )}
      {data.map((a) => (
        <article
          key={a.id}
          id={"assessment-" + a.id}
          className="my-6 rounded-xl border border-slate-700 bg-slate-900 p-5"
        >
          <h2 className="text-xl font-bold">{stages[a.status as Stage]}</h2>
          {a.feedback && (
            <p className="mt-3 break-words text-amber-100">
              Staff note — {a.feedback}
            </p>
          )}
          <Summary brief={a.brief} />
          {a.status === "submitted" && (
            <p>
              Staff will check your data and scope. Return here for updates. No
              payment is due.
            </p>
          )}
          {a.status === "approved" && <Delivery id={a.id} org={org} />}
          {a.status === "draft" && !query.edit && (
            <>
              <Link className="text-sky-300" href="?edit=1">
                Edit draft
              </Link>
              {submissionEnabled() ? (
                <form
                  action={submit.bind(null, org, a.id, a.revision)}
                  className="mt-5 grid gap-4"
                >
                  <label>
                    <input type="checkbox" required name="confirm" /> I reviewed
                    these {sample ? "fictional" : "purchase"} rows and authorize
                    staff review. Submission locks editing until staff request
                    changes.
                  </label>
                  <button className="rounded-lg bg-teal-700 p-3 font-bold">
                    Submit for scope review
                  </button>
                </form>
              ) : (
                <p>Submission is paused.</p>
              )}
            </>
          )}
        </article>
      ))}
      {(!current ||
        current.status === "clarify" ||
        (current.status === "draft" && query.edit)) && (
        <SavingsForm
          sample={sample}
          org={org}
          id={current?.id ?? null}
          revision={current?.revision ?? 0}
          initial={current?.brief}
        />
      )}
    </section>
  );
}
