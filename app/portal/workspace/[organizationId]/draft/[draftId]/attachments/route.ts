import type { NextRequest } from "next/server";
import { attachmentBucket, attachmentNamePattern, isSameOriginAttachmentPost, isSupportedPdf, readAttachmentForm, safePdfName } from "@/src/procurement/attachments";
import { isUuid } from "@/src/procurement/intake";
import { attachmentsEnabled } from "@/src/procurement/portal-config";
import { requirePortalUser } from "@/src/procurement/portal-session";

type AttachmentContext = RouteContext<"/portal/workspace/[organizationId]/draft/[draftId]/attachments">;

async function attachmentAccess(context: AttachmentContext) {
  const { organizationId, draftId } = await context.params;
  if (!attachmentsEnabled() || !isUuid(organizationId) || !isUuid(draftId)) return null;
  const { client } = await requirePortalUser(true);
  const { data } = await client.from("procurement_requests").select("status")
    .eq("organization_id", organizationId).eq("id", draftId).maybeSingle();
  if (!data) return null;
  return {
    storage: client.storage.from(attachmentBucket),
    folder: `${organizationId}/${draftId}`,
    draftUrl: `/portal/workspace/${organizationId}/draft/${draftId}`,
    editable: data.status === "draft",
  };
}

export async function GET(request: NextRequest, context: AttachmentContext) {
  const name = request.nextUrl.searchParams.get("file");
  if (!name || !attachmentNamePattern.test(name)) return new Response(null, { status: 404 });
  const access = await attachmentAccess(context);
  if (!access) return new Response(null, { status: 404 });

  const { data, error } = await access.storage.download(`${access.folder}/${name}`, {}, { cache: "no-store" });
  if (error || !data) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${name.slice(38)}"`,
      "Content-Type": "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest, context: AttachmentContext) {
  if (!isSameOriginAttachmentPost(request)) return new Response(null, { status: 403 });
  const access = await attachmentAccess(context);
  if (!access?.editable) return new Response(null, { status: 404 });
  // Keep the browser on its current host so the portal session cookie follows the redirect.
  const returnToDraft = (status: string) => new Response(null, {
    status: 303,
    headers: { Location: `${access.draftUrl}?attachment=${status}#attachments` },
  });
  const form = await readAttachmentForm(request);
  if (!form) return returnToDraft("invalid");

  if (form.get("intent") === "remove") {
    const name = form.get("name");
    if (typeof name !== "string" || !attachmentNamePattern.test(name)) return returnToDraft("invalid");
    const { data, error } = await access.storage.remove([`${access.folder}/${name}`]);
    return returnToDraft(error || !data?.length ? "failed" : "removed");
  }

  const file = form.get("file");
  if (!(file instanceof File) || !(await isSupportedPdf(file))) return returnToDraft("invalid");
  const name = `${crypto.randomUUID()}__${safePdfName(file.name)}`;
  const { error } = await access.storage.upload(`${access.folder}/${name}`, file, {
    upsert: false,
    contentType: "application/pdf",
    cacheControl: "0",
  });
  return returnToDraft(error ? "failed" : "uploaded");
}
