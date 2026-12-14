import "server-only";
import { createHash } from "node:crypto";
import { findStandaloneProduct, release } from "./catalog";
import type { Store } from "./server";
import { checksums } from "./checksums";

export async function productZip(config: Store, slug: string) {
  const product = findStandaloneProduct(slug);
  const digest = checksums[slug];
  if (!product || !digest) throw new Error("Unknown release");
  const bucket = "kk-digital-products";
  const storage = config.database.storage;
  const info = await storage.getBucket(bucket);
  if (info.error || info.data?.public !== false)
    throw new Error("Private bucket required");
  const { data, error } = await storage
    .from(bucket)
    .download(`${release}/${product.slug}.zip`);
  if (error || !data) throw new Error("Product unavailable");
  const body = await data.arrayBuffer();
  if (
    createHash("sha256").update(new Uint8Array(body)).digest("hex") !== digest
  )
    throw new Error("Product checksum mismatch");
  return body;
}
