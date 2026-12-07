export const attachmentBucket = "sourcing-attachments";
export const attachmentLimit = 4 * 1024 * 1024;
export const attachmentNamePattern = /^[0-9a-f-]{36}__[A-Za-z0-9_-]{1,80}\.pdf$/;

export function safePdfName(filename: string) {
  const stem = filename.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 80);
  return `${stem || "document"}.pdf`;
}

export async function isSupportedPdf(file: File) {
  if (file.type !== "application/pdf" || !/\.pdf$/i.test(file.name) ||
      file.size < 5 || file.size > attachmentLimit) return false;
  return await file.slice(0, 5).text() === "%PDF-";
}

export async function readAttachmentForm(request: Request) {
  const limit = attachmentLimit + 64 * 1024;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data;") || !request.body) return null;
  const length = request.headers.get("content-length");
  if (length !== null && Number(length) > limit) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(new Uint8Array(value));
    }
    return await new Response(new Blob(chunks), { headers: { "Content-Type": contentType } }).formData();
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function isSameOriginAttachmentPost(request: Request) {
  const origin = request.headers.get("origin");
  // No-referrer pages may send an opaque Origin on a native form POST.
  // Fetch Metadata still distinguishes a same-origin form from an embedded one.
  if (origin === "null") return request.headers.get("sec-fetch-site") === "same-origin";
  return origin === new URL(request.url).origin;
}
