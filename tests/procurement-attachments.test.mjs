import assert from "node:assert/strict";
import test from "node:test";
import { attachmentLimit, attachmentNamePattern, isSameOriginAttachmentPost, isSupportedPdf, readAttachmentForm, safePdfName } from "../src/procurement/attachments.ts";

test("PDF attachments must have a PDF signature, extension and bounded size", async () => {
  assert.equal(await isSupportedPdf(new File(["%PDF-1.5"], "drawing.pdf", { type: "application/pdf" })), true);
  assert.equal(await isSupportedPdf(new File(["<html>"], "drawing.pdf", { type: "application/pdf" })), false);
  assert.equal(await isSupportedPdf(new File(["%PDF-1.5"], "drawing.html", { type: "application/pdf" })), false);
  assert.equal(await isSupportedPdf(new File(["%PDF-", new Uint8Array(attachmentLimit)], "large.pdf", { type: "application/pdf" })), false);

  const name = `${crypto.randomUUID()}__${safePdfName('../Spec Rev A #1.pdf')}`;
  assert.equal(attachmentNamePattern.test(name), true);
  assert.equal(name.includes("/"), false);
});

test("multipart intake rejects oversized bodies even without Content-Length", async () => {
  const request = new Request("http://localhost/upload", {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=fixture" },
    body: new Uint8Array(attachmentLimit + 64 * 1024 + 1),
  });
  assert.equal(await readAttachmentForm(request), null);

  const form = new FormData();
  form.set("file", new File(["%PDF-1.5"], "drawing.pdf", { type: "application/pdf" }));
  const received = await readAttachmentForm(new Request("http://localhost/upload", { method: "POST", body: form }));
  assert.equal(await isSupportedPdf(received.get("file")), true);
});

test("native attachment forms accept an opaque Origin only with same-origin fetch metadata", () => {
  const request = (headers) => new Request("http://localhost:3000/upload", { method: "POST", headers });
  assert.equal(isSameOriginAttachmentPost(request({ origin: "http://localhost:3000" })), true);
  assert.equal(isSameOriginAttachmentPost(request({ origin: "null", "sec-fetch-site": "same-origin" })), true);
  assert.equal(isSameOriginAttachmentPost(request({ origin: "null", "sec-fetch-site": "cross-site" })), false);
  assert.equal(isSameOriginAttachmentPost(request({ origin: "null" })), false);
  assert.equal(isSameOriginAttachmentPost(request({ origin: "https://elsewhere.test", "sec-fetch-site": "same-origin" })), false);
});
