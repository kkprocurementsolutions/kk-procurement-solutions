import "server-only";
import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { isUuid } from "./intake";
import { requireFulfillmentStaff } from "./fulfillment-staff";
import { portalServerDatabase } from "./portal-database";

export async function manualPreview(orderId: string, revision: string) {
  await requireFulfillmentStaff();
  const db = portalServerDatabase();
  if (!db || process.env.KK_MANUAL_PDF_ENABLED !== "true" || !isUuid(orderId) || !isUuid(revision)) notFound();
  const {data, error} = await db.rpc("preview_manual_pdf", {target: orderId, expected: revision});
  if (error || !data?.pdf) notFound();
  const pdf = Buffer.from(data.pdf, "base64");
  const hash = createHash("sha256").update(pdf).digest("hex");
  if (hash !== data.digest) notFound();
  return { pdf, hash };
}
