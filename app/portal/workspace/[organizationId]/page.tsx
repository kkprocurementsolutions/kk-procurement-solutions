import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/src/procurement/intake";
import { savingsIntakeTable, savingsSandbox, submissionEnabled } from "@/src/procurement/portal-config";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function OrganizationPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  if (!isUuid(organizationId)) notFound();
  const { client, user } = await requirePortalUser();
  const { data: organization, error } = await client.from("organizations").select("name, owner_id").eq("id", organizationId).maybeSingle();
  if (error) throw new Error("Workspace could not be loaded");
  if (!organization) notFound();

  const { data: requests, error: requestError } = await client
    .from("procurement_requests")
    .select("id, details, status")
    .eq("organization_id", organizationId)
    .order("updated_at", { ascending: false });
  if (requestError) throw new Error("Requests could not be loaded");
  const drafts = requests.filter(({ status }) => status === "draft");
  const submitted = requests.filter(({ status }) => status === "submitted");

  const base = `/portal/workspace/${organizationId}/draft`;
  return (
    <>
      <Link href="/portal/workspace" className="text-sm font-medium text-sky-300 underline-offset-4 hover:underline">← All workspaces</Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <h1 className="break-words text-4xl font-bold tracking-tight">{organization.name}</h1>
          <p className="mt-2 text-slate-300">Manage your supplier discovery requests.</p>
        </div>
        <Link href={`${base}/new`} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold hover:bg-blue-500">New sourcing draft</Link>
      </div>

      {savingsIntakeTable() && organization.owner_id === user.id && <Link className="mt-6 block rounded-xl border border-teal-600 p-5 font-semibold text-teal-300" href={`/portal/workspace/${organizationId}/savings`}>Savings Assessment · $299{savingsSandbox() ? " · Sandbox" : ""} →</Link>}
      <RequestList title="Draft requests" requests={drafts} base={base} />
      {submissionEnabled() && submitted.length > 0 && (
        <RequestList title="Submitted requests" requests={submitted} base={base} submitted />
      )}
    </>
  );
}

type RequestSummary = { id: string; details: { product_name?: string; product_category?: string } };

function RequestList({ title, requests, base, submitted = false }: {
  title: string;
  requests: RequestSummary[];
  base: string;
  submitted?: boolean;
}) {
  return (
    <section className="mt-9 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="border-b border-slate-800 px-5 py-4 sm:px-6">
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {requests.length ? (
        <ul className="divide-y divide-slate-800">
          {requests.map(({ id, details }) => (
            <li key={id}>
              <Link href={`${base}/${id}${submitted ? "/review" : ""}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-800 sm:px-6">
                <span className="min-w-0">
                  <span className="block break-words font-semibold">{details.product_name || "Untitled sourcing request"}</span>
                  {details.product_category && <span className="mt-1 block break-words text-sm text-slate-400">{details.product_category}</span>}
                </span>
                <span aria-hidden="true" className="shrink-0 text-sky-300">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="px-5 py-7 text-slate-300 sm:px-6">Create a draft to start collecting product requirements.</p>}
    </section>
  );
}
