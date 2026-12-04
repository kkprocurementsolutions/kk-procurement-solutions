import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/src/procurement/intake";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function OrganizationPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  if (!isUuid(organizationId)) notFound();
  const { client } = await requirePortalUser();
  const { data: organization, error } = await client.from("organizations").select("name").eq("id", organizationId).maybeSingle();
  if (error) throw new Error("Workspace could not be loaded");
  if (!organization) notFound();

  const { data: drafts, error: draftError } = await client
    .from("procurement_requests")
    .select("id, details")
    .eq("organization_id", organizationId)
    .eq("status", "draft")
    .order("updated_at", { ascending: false });
  if (draftError) throw new Error("Drafts could not be loaded");

  const base = `/portal/workspace/${organizationId}/draft`;
  return (
    <>
      <Link href="/portal/workspace" className="text-sm text-blue-300 underline">All workspaces</Link>
      <h1 className="mt-3 text-4xl font-bold">{organization.name}</h1>
      <Link href={`${base}/new`} className="mt-5 inline-block rounded-lg bg-blue-600 px-4 py-2 font-semibold">New sourcing draft</Link>
      <h2 className="mt-8 text-2xl font-semibold">Draft requests</h2>
      {drafts.length ? (
        <ul className="mt-3 space-y-3">
          {drafts.map(({ id, details }) => (
            <li key={id}><Link href={`${base}/${id}`} className="text-blue-300 underline">{details.product_name || "Untitled sourcing request"}</Link></li>
          ))}
        </ul>
      ) : <p className="mt-3 text-slate-300">No drafts yet.</p>}
    </>
  );
}
