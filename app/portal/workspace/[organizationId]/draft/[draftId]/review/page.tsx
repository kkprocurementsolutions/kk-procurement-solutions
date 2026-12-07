import Link from "next/link";
import { notFound } from "next/navigation";
import { submitSourcingRequest } from "@/app/portal/actions";
import { Attachments } from "@/components/portal/attachments";
import { ReportCheckout } from "@/components/portal/report-checkout";
import { SubmissionForm } from "@/components/portal/forms";
import { intakeFields, isUuid, missingSubmissionFields } from "@/src/procurement/intake";
import { submissionEnabled } from "@/src/procurement/portal-config";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function ReviewPage({ params, searchParams }: {
  params: Promise<{ organizationId: string; draftId: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { organizationId, draftId } = await params;
  if (!submissionEnabled() || !isUuid(organizationId) || !isUuid(draftId)) notFound();
  const { client } = await requirePortalUser();
  const { data: request, error } = await client.from("procurement_requests").select("details, status, updated_at")
    .eq("organization_id", organizationId).eq("id", draftId).maybeSingle();
  if (error) throw new Error("Sourcing request could not be loaded");
  if (!request) notFound();

  const workspace = `/portal/workspace/${organizationId}`;
  const submitted = request.status === "submitted";
  const missing = missingSubmissionFields(request.details);
  const fields = intakeFields.filter(({ name }) => request.details[name]?.trim());

  return (
    <div className="max-w-3xl">
      <Link href={workspace} className="text-sm font-medium text-sky-300 underline-offset-4 hover:underline">← Back to workspace</Link>
      <h1 className="mt-5 text-4xl font-bold tracking-tight">{submitted ? "Sourcing request submitted" : "Review sourcing request"}</h1>
      <p className="mt-3 text-slate-300">
        {submitted ? "View your submitted requirements and next steps for this project." : "Check the saved details before sending this request for intake review."}
      </p>

      {!submitted && <Link href={`${workspace}/draft/${draftId}`} className="mt-4 inline-block font-medium text-sky-300 underline underline-offset-4">Edit saved draft</Link>}

      {fields.length > 0 && (
        <dl className="mt-7 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900">
          {fields.map(({ name, label }) => (
            <div key={name} className="grid gap-1 px-5 py-4 sm:grid-cols-[1fr_2fr] sm:gap-5">
              <dt className="text-sm font-medium text-slate-300">{label}</dt>
              <dd className="break-words whitespace-pre-wrap">{request.details[name]}</dd>
            </div>
          ))}
        </dl>
      )}

      {submitted && (
        <ReportCheckout client={client} organizationId={organizationId} draftId={draftId} returned={(await searchParams).checkout === "returned"} />
      )}

      <Attachments client={client} organizationId={organizationId} draftId={draftId} />

      {!submitted && (missing.length ? (
        <section aria-labelledby="missing-details" className="mt-7 rounded-xl border border-amber-800 bg-amber-950/30 px-5 py-4">
          <h2 id="missing-details" className="font-semibold text-amber-200">Complete these fields before submitting</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-200">
            {missing.map(({ name, label }) => <li key={name}>{label}</li>)}
          </ul>
        </section>
      ) : (
        <SubmissionForm submit={submitSourcingRequest.bind(null, organizationId, draftId, request.updated_at)} />
      ))}
    </div>
  );
}
