import { attachmentBucket, attachmentNamePattern } from "@/src/procurement/attachments";
import { attachmentsEnabled } from "@/src/procurement/portal-config";
import type { requirePortalUser } from "@/src/procurement/portal-session";

const feedback = {
  uploaded: "Attachment uploaded.",
  removed: "Attachment removed from this draft.",
  invalid: "Choose a PDF up to 4 MB.",
  failed: "The attachment could not be changed. Refresh and try again.",
} as const;

export async function Attachments({
  client, organizationId, draftId, editable, outcome,
}: {
  client: Awaited<ReturnType<typeof requirePortalUser>>["client"];
  organizationId: string;
  draftId: string;
  editable?: boolean;
  outcome?: string;
}) {
  if (!attachmentsEnabled()) return null;
  const endpoint = `/portal/workspace/${organizationId}/draft/${draftId}/attachments`;
  const { data, error } = await client.storage.from(attachmentBucket).list(`${organizationId}/${draftId}`, {
    limit: 100,
    sortBy: { column: "created_at", order: "desc" },
  });
  const files = data?.filter(({ name }) => attachmentNamePattern.test(name)) ?? [];
  const message = outcome && Object.hasOwn(feedback, outcome) ? feedback[outcome as keyof typeof feedback] : null;

  return (
    <section id="attachments" aria-labelledby="attachment-title" className="mt-7 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
      <h2 id="attachment-title" className="text-lg font-semibold">Supporting documents <span className="ml-1 text-sm font-normal text-slate-400">Optional</span></h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
        You can start with a redacted brief. Share only what’s needed for intake review and what your organization has authorized you to share.
      </p>
      {message && <p role={outcome === "invalid" || outcome === "failed" ? "alert" : "status"} className="mt-3 text-sm text-sky-200">{message}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-amber-200">Attachments could not be loaded. Refresh to try again.</p>}
      {!!files.length && (
        <ul className="mt-4 divide-y divide-slate-800">
          {files.map(({ name }) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <a href={`${endpoint}?file=${encodeURIComponent(name)}`} download className="break-all text-sm text-sky-300 underline underline-offset-4">{name.slice(38)}</a>
              {editable && (
                <form method="post" encType="multipart/form-data" action={endpoint}>
                  <input type="hidden" name="intent" value="remove" />
                  <input type="hidden" name="name" value={name} />
                  <button aria-label={`Remove ${name.slice(38)}`} className="text-sm text-slate-300 underline underline-offset-4">Remove</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && !error && (
        <form method="post" encType="multipart/form-data" action={endpoint} className="mt-5 flex flex-wrap items-end gap-3">
          <label className="block text-sm text-slate-300">
            <span className="block">Choose a PDF up to 4 MB</span>
            <input name="file" type="file" accept=".pdf,application/pdf" required className="mt-2 max-w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-slate-100" />
          </label>
          <button className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold hover:border-sky-400">Upload PDF</button>
        </form>
      )}
    </section>
  );
}
