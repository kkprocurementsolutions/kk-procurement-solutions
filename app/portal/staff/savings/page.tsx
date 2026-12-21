import { Delivery } from "@/app/portal/savings/delivery";
import Link from "next/link";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { sandbox } from "@/app/portal/savings/access";
import { decide } from "@/app/portal/savings/actions";
import { Summary } from "@/app/portal/savings/summary";
export default async function Review({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireFulfillmentStaff();
  const query = await searchParams;
  const { data, error } = await sandbox()
    .from("savings_assessments")
    .select("id,organization_id,brief,feedback,revision,updated_at")
    .eq("status", "submitted")
    .order("updated_at")
    .limit(20);
  if (error) throw Error("Could not load savings queue.");
  const approved = await sandbox()
    .from("savings_assessments")
    .select("id,organization_id,brief,feedback")
    .eq("status", "approved")
    .order("updated_at", { ascending: false })
    .limit(10);
  if (approved.error) throw Error("Cannot load approvals.");
  return (
    <section className="mx-auto max-w-3xl">
      <Link className="text-sky-300" href="/portal/staff">
        ← Staff dashboard
      </Link>
      <h1 className="my-5 text-3xl font-bold">Savings assessment review</h1>
      <p>Sandbox · $299 · Oldest 20 pending submissions · No live payments</p>
      {query.saved && <p role="status">Decision saved.</p>}
      {query.error && (
        <p role="alert">Check the latest revision and review note.</p>
      )}
      {!data.length && <p className="mt-6">No assessments awaiting review.</p>}
      {data.map((a) => (
        <article className="mt-6 rounded-xl bg-slate-900 p-5" key={a.id}>
          <h2 className="break-all font-bold">Workspace {a.organization_id}</h2>
          <Summary brief={a.brief} />
          {a.feedback && (
            <p className="break-words">Previous note — {a.feedback}</p>
          )}
          <form
            className="mt-4 grid gap-4"
            action={decide.bind(null, a.id, a.revision)}
          >
            <label>
              Scope or clarification for the customer
              <textarea
                required
                minLength={10}
                maxLength={800}
                name="feedback"
                className="mt-2 block w-full rounded border bg-slate-950 p-3"
              />
            </label>
            <button
              className="rounded border p-3"
              name="decision"
              value="clarify"
            >
              Request clarification
            </button>
            <button
              className="rounded bg-teal-700 p-3"
              name="decision"
              value="approved"
            >
              Approve scope only
            </button>
          </form>
        </article>
      ))}
      <h2 className="mt-8 text-xl">Latest 10 approvals</h2>
      {approved.data.map((a) => (
        <article key={a.id} className="mt-6 rounded-xl bg-slate-900 p-5">
          <h3 className="break-all">Workspace {a.organization_id}</h3>
          <Summary brief={a.brief} />
          <p className="break-words">{a.feedback}</p>
          <Delivery id={a.id} org={a.organization_id} staff />
        </article>
      ))}
    </section>
  );
}
