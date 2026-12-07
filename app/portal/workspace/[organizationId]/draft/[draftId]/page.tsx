import Link from "next/link";
import { notFound } from "next/navigation";
import { saveDraft } from "@/app/portal/actions";
import { Attachments } from "@/components/portal/attachments";
import { DraftForm } from "@/components/portal/forms";
import { isUuid } from "@/src/procurement/intake";
import { submissionEnabled } from "@/src/procurement/portal-config";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function DraftPage({ params, searchParams }: {
  params: Promise<{ organizationId: string; draftId: string }>;
  searchParams: Promise<{ saved?: string; attachment?: string }>;
}) {
  const { organizationId, draftId } = await params;
  const isNew = draftId === "new";
  if (!isUuid(organizationId) || (!isNew && !isUuid(draftId))) notFound();
  const { client } = await requirePortalUser();
  const { data: organization, error } = await client.from("organizations").select("name").eq("id", organizationId).maybeSingle();
  if (error) throw new Error("Workspace could not be loaded");
  if (!organization) notFound();

  let initial = {};
  if (!isNew) {
    const { data: draft, error } = await client.from("procurement_requests").select("details")
      .eq("organization_id", organizationId).eq("id", draftId).eq("status", "draft").maybeSingle();
    if (error) throw new Error("Draft could not be loaded");
    if (!draft) notFound();
    initial = draft.details;
  }

  const { saved, attachment } = await searchParams;

  return (
    <>
      <Link href={`/portal/workspace/${organizationId}`} className="text-sm font-medium text-sky-300 underline-offset-4 hover:underline">← Back to workspace</Link>
      <h1 className="mt-5 text-4xl font-bold tracking-tight">{isNew ? "New sourcing draft" : "Edit sourcing draft"}</h1>
      <p className="mt-3 text-slate-300">Save what you know and return to finish it later. Include only information your business is authorized to share.</p>
      {!isNew && saved === "1" && <p role="status" className="mt-5 rounded-lg border border-emerald-800 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">Draft saved.</p>}
      <DraftForm initial={initial} save={saveDraft.bind(null, organizationId, isNew ? null : draftId)} />
      {!isNew && <Attachments client={client} organizationId={organizationId} draftId={draftId} editable outcome={attachment} />}
      {!isNew && submissionEnabled() && (
        <Link href={`/portal/workspace/${organizationId}/draft/${draftId}/review`} className="mt-5 inline-block text-sm font-medium text-sky-300 underline underline-offset-4">
          Review saved draft
        </Link>
      )}
    </>
  );
}
