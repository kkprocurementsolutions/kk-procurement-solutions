"use server";

import { notFound, redirect } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { supplierLibraryEnabled } from "@/src/procurement/portal-config";
import { portalServerDatabase } from "@/src/procurement/portal-database";

export async function saveSupplierEvidence(form: FormData) {
  const reviewer = await requireFulfillmentStaff(true);
  if (!supplierLibraryEnabled()) notFound();
  const database = portalServerDatabase();
  const supplierName = String(form.get("supplier") ?? "").trim();
  const country = String(form.get("country") ?? "").trim();
  const capabilities = String(form.get("capabilities") ?? "").trim();
  const observation = String(form.get("observation") ?? "").trim();
  const source = URL.parse(String(form.get("source") ?? "").trim());

  if (!supplierName || supplierName.length > 160 || !country || country.length > 80 ||
      !capabilities || capabilities.length > 400 || !observation || observation.length > 600 ||
      source?.protocol !== "https:" || source.username || source.password || source.href.length > 600 ||
      form.get("publicEvidence") !== "on") {
    redirect("/portal/staff/suppliers?result=invalid");
  }
  if (!database) redirect("/portal/staff/suppliers?result=failed");

  source.hash = "";
  const { error } = await database.from("procurement_supplier_evidence").upsert({
    supplier_name: supplierName,
    country,
    capabilities,
    observation,
    source_url: source.href,
    reviewed_on: new Date().toISOString().slice(0, 10),
    reviewed_by: reviewer.id,
  }, { onConflict: "source_url" });

  redirect(`/portal/staff/suppliers?result=${error ? "failed" : "saved"}`);
}
