import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { supplierLibraryEnabled } from "@/src/procurement/portal-config";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { findSupplierEvidence } from "@/src/procurement/supplier-library";
import { saveSupplierEvidence } from "./actions";

export const metadata: Metadata = { title: "Supplier evidence library" };

const pageSize = 20;
const fieldClass = "w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100";
const controls = [
  { name: "supplier", label: "Supplier name", maxLength: 160 },
  { name: "country", label: "Manufacturing country", maxLength: 80 },
  { name: "capabilities", label: "Product and capability keywords", maxLength: 400 },
  { name: "source", label: "Public evidence URL", maxLength: 600, type: "url" },
] as const;

export default async function SupplierLibrary({ searchParams }: {
  searchParams: Promise<{ q?: string; result?: string; page?: string }>;
}) {
  await requireFulfillmentStaff();
  if (!supplierLibraryEnabled()) notFound();

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 100_000 ? requestedPage : 1;
  const database = portalServerDatabase();
  const evidence = database && await findSupplierEvidence(database, query, (page - 1) * pageSize, pageSize + 1);
  const result = params.result === "saved" ? "Supplier evidence saved."
    : params.result === "invalid" ? "Complete all fields and confirm that the evidence is public."
      : params.result === "failed" ? "The evidence couldn’t be saved. Try again." : null;
  const pageUrl = (number: number) => `/portal/staff/suppliers?q=${encodeURIComponent(query)}&page=${number}`;

  return (
    <>
      <Link href="/portal/staff" className="text-sm font-semibold text-sky-300 hover:underline">← Report fulfillment</Link>
      <h1 className="mt-5 text-4xl font-bold tracking-tight">Supplier evidence library</h1>
      <p className="mt-2 text-slate-300">Save public supplier sources for use across sourcing projects.</p>
      {result && <p role="status" className="mt-4 text-sky-200">{result}</p>}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="saved-evidence">
          <h2 id="saved-evidence" className="text-xl font-semibold">Saved evidence</h2>
          <form className="mt-4 flex flex-wrap items-end gap-2">
            <label className="min-w-40 flex-1 text-sm font-semibold">Find suppliers
              <input name="q" defaultValue={query} maxLength={120} placeholder="golf embroidery Vietnam"
                className={`mt-1 ${fieldClass}`} />
            </label>
            <button className="rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950">Search</button>
          </form>
          {(!evidence || evidence.error) && <p role="alert" className="mt-4 text-amber-200">Supplier evidence couldn’t be loaded.</p>}
          {evidence?.data?.length === 0 && <p className="mt-4 text-slate-300">No matching records.</p>}
          <div className="mt-4 grid gap-3">
            {evidence?.data?.slice(0, pageSize).map((entry) => (
              <article key={entry.source_url} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                <h3 className="break-words font-semibold">{entry.supplier_name}</h3>
                <p className="mt-1 text-sm text-slate-400">{entry.country} · Reviewed {entry.reviewed_on}</p>
                <p className="mt-2 break-words text-sm text-slate-300">{entry.observation}</p>
                <a href={entry.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-sky-300 underline">View public source</a>
              </article>
            ))}
          </div>
          {(page > 1 || (evidence?.data?.length ?? 0) > pageSize) && (
            <nav aria-label="Supplier evidence pages" className="mt-4 flex gap-4 text-sm font-semibold text-sky-300">
              {page > 1 && <Link href={pageUrl(page - 1)}>Previous page</Link>}
              {(evidence?.data?.length ?? 0) > pageSize && <Link href={pageUrl(page + 1)}>Next page</Link>}
            </nav>
          )}
        </section>
        <section aria-labelledby="save-evidence" className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 id="save-evidence" className="text-xl font-semibold">Save verified evidence</h2>
          <p className="mt-2 text-sm text-slate-300">Using a saved source URL updates its evidence and review date.</p>
          <form action={saveSupplierEvidence} className="mt-4 grid gap-3">
            {controls.map((field) => (
              <label key={field.name} className="text-sm font-semibold">{field.label}
                <input name={field.name} type={"type" in field ? field.type : "text"} maxLength={field.maxLength}
                  required className={`mt-1 ${fieldClass}`} />
              </label>
            ))}
            <label className="text-sm font-semibold">What the source verifies
              <textarea name="observation" required maxLength={600} rows={4} className={`mt-1 ${fieldClass}`} />
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-300">
              <input type="checkbox" name="publicEvidence" required className="mt-1" />
              I reviewed this public source and excluded private customer and supplier information.
            </label>
            <button className="justify-self-start rounded-lg bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950">Save evidence</button>
          </form>
        </section>
      </div>
    </>
  );
}
