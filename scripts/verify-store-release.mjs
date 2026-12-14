import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { checksums } from "../src/store/checksums.ts";
import { release, standaloneProducts } from "../src/store/catalog.ts";

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const files = [];
for (const { slug } of standaloneProducts) {
  const bytes = await readFile(
    new URL(`../private/products/${slug}.zip`, import.meta.url),
  );
  if (digest(bytes) !== checksums[slug])
    throw Error(`Review release checksum for ${slug}`);
  files.push({ key: `${release}/${slug}.zip`, bytes });
}
if (files.length !== 3) throw Error("Review launch list");
console.log("Verified three local release ZIPs");

if (process.argv.length > 2) {
  const [, , mode, ref] = process.argv;
  const { KK_STORE_SUPABASE_URL: url, KK_STORE_SUPABASE_SECRET: secret } =
    process.env;
  if (
    !["--upload", "--verify"].includes(mode) ||
    !/^[a-z]{20}$/.test(ref ?? "") ||
    url !== `https://${ref}.supabase.co` ||
    !secret
  )
    throw Error(
      "Specify --verify or --upload and the matching store project reference",
    );
  const client = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = "kk-digital-products";
  const info = await client.storage.getBucket(bucket);
  if (info.error || info.data?.public !== false)
    throw Error("Existing private bucket required");
  const storage = client.storage.from(bucket);
  for (const { key, bytes } of files) {
    if (mode === "--upload") {
      const { error } = await storage.upload(key, bytes, {
        contentType: "application/zip",
        upsert: false,
        cacheControl: "0",
      });
      if (error && String(error.statusCode) !== "409")
        throw Error(`Upload failed: ${key}`);
    }
    const { data, error } = await storage.download(key);
    if (error || !data || !bytes.equals(Buffer.from(await data.arrayBuffer())))
      throw Error(`Remote file missing or different: ${key}`);
    console.log("Verified private object", key);
  }
}
