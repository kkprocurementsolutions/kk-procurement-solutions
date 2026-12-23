import { isUuid } from "@/src/procurement/intake";
import { Delivery } from "@/app/portal/savings/delivery";
import Link from "next/link";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { assessments, intakeTable } from "@/app/portal/savings/access";
import { decide } from "@/app/portal/savings/actions";
import { Summary } from "@/app/portal/savings/summary";
function pageNumber(value?: string) {
  return typeof value === "string" && /^[1-9]\d{0,6}$/.test(value)
    ? Number(value)
    : 1;
}
function Pages({
  section,
  pending,
  approved,
  more,
}: {
  section: "pending" | "approved";
  pending: number;
  approved: number;
  more: boolean;
}) {
  const page = section === "pending" ? pending : approved;
  const href = (n: number) => ({
    pathname: "/portal/staff/savings",
    query: { pending, approved, [section]: n },
    hash: section,
  });
  if (page === 1 && !more) return null;
  return (
    <nav aria-label={section + " assessments"} className="my-4 flex gap-5">
      {page > 1 && (
        <Link className="text-sky-300" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span>Page {page}</span>
      {more && (
        <Link className="text-sky-300" href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
// Native form posts need an Origin even before hydration. Keep external referrers private.
export const metadata = { referrer: "same-origin" } as const;

export default async function Review({
  searchParams,
}: {
  searchParams: Promise<{
    request?:string;
    pending?: string;
    approved?: string;
    saved?: string;
    error?: string;
  }>;
}) {
  const query = await searchParams;
  const focus=typeof query.request==="string" && isUuid(query.request)?query.request:"";
  await requireFulfillmentStaff(false,focus?"savings."+focus:"");
  const rows=()=>focus?assessments().select("id,organization_id,brief,feedback,revision,updated_at").eq("id",focus):assessments().select("id,organization_id,brief,feedback,revision,updated_at");
  const pending = pageNumber(query.pending),
    approvals = pageNumber(query.approved);
  const { data, error } = await rows()
    .eq("status", "submitted")
    .order("updated_at")
    .order("id")
    .range((pending - 1) * 20, pending * 20);
  if (error) throw Error("Could not load savings queue.");
  const approved = await rows()
    .eq("status", "approved")
    .order("updated_at", { ascending: false })
    .order("id")
    .range((approvals - 1) * 10, approvals * 10);
  if (approved.error) throw Error("Cannot load approvals.");
  return (
    <section className="mx-auto max-w-3xl">
      <Link className="text-sky-300" href="/portal/staff">
        ← Staff dashboard
      </Link>
      <h1 className="my-5 text-3xl font-bold">Savings assessment review</h1><p className="my-4 rounded border border-teal-700 p-4">Manual fulfillment · For the first 10 paid orders across both products, record the owner, approved scope, payment, due date and PDF review in the launch log. Release only after checking the recipient and matching payment. Continue manual review until a separate decision.</p>
      <p>{intakeTable() === "savings_assessments" ? "Sandbox · No live payments" : "Scope review"} · $299 · Oldest submissions first</p>
      {query.saved && <p role="status">Decision saved.</p>}
      {query.error && (
        <p role="alert">Check the latest revision and review note.</p>
      )}
      {focus && <Link className="block underline" href="/portal/staff/savings">View all assessments</Link>}
      <h2 id="pending" className="mt-8 text-xl">
        Awaiting review
      </h2>
      {!data.length && (
        <p className="mt-6">No pending assessments on this page.</p>
      )}
      {data.slice(0, 20).map((a) => (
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
      <Pages
        section="pending"
        pending={pending}
        approved={approvals}
        more={data.length > 20}
      />
      <h2 id="approved" className="mt-8 text-xl">
        Approved assessments
      </h2>
      {approved.data.slice(0, 10).map((a) => (
        <article key={a.id} className="mt-6 rounded-xl bg-slate-900 p-5">
          <h3 className="break-all">Workspace {a.organization_id}</h3>
          <Summary brief={a.brief} />
          <p className="break-words">{a.feedback}</p>
          <Delivery id={a.id} org={a.organization_id} staff />
        </article>
      ))}
      <Pages
        section="approved"
        pending={pending}
        approved={approvals}
        more={approved.data.length > 10}
      />
    </section>
  );
}
