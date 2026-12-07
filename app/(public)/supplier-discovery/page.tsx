import type { Metadata } from "next";
import Link from "next/link";
import { portalConfig } from "@/src/procurement/portal-config";

export const metadata: Metadata = {
  title: "Supplier Discovery & Sourcing Intelligence",
  description: "Learn about KK Procurement Solutions’ planned evidence-based supplier discovery reports.",
  alternates: { canonical: "/supplier-discovery" },
};

const reportSections = [
  { title: "Supplier shortlist", description: "Review candidate websites, manufacturing locations and relevant capabilities in one place." },
  { title: "Fit and risk assessment", description: "Compare candidates against your process, volume, delivery and certification requirements." },
  { title: "Sources and verification", description: "See dated sources, evidence gaps and the questions to resolve before qualifying a supplier." },
];

export default function SupplierDiscoveryPage() {
  return (
    <>
      <section className="border-b border-slate-800 bg-slate-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 md:px-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-24">
          <div>
            <p className="text-sm font-semibold text-sky-300">Supplier Discovery · Pilot in development</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              Find manufacturers worth a closer look.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              Get a sourcing shortlist built around your product, production volumes and target markets. See the evidence behind each candidate before investing time in qualification.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/contact" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500">Discuss your sourcing project</Link>
              <Link href="/supplier-discovery/sample-report" className="rounded-lg border border-slate-700 px-5 py-3 font-semibold text-slate-100 hover:border-sky-400">View sample report</Link>
            </div>
            {portalConfig() && <Link href="/portal" prefetch={false} className="mt-6 inline-block text-sm font-medium text-sky-300 underline underline-offset-4">Already testing? Open the customer portal</Link>}
          </div>

          <figure className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-xl shadow-black/25">
            <figcaption className="border-b border-slate-800 px-6 py-4 text-sm font-medium text-slate-300">
              Sourcing report outline
            </figcaption>
            <div className="px-6 py-7 sm:px-8">
              <h2 className="text-xl font-semibold">Supplier Discovery Report</h2>
              <dl className="mt-5 divide-y divide-slate-800">
                {[
                  ["Project brief", "Product, volumes and sourcing objectives"],
                  ["Candidate comparison", "Manufacturing evidence and fit factors"],
                  ["Evidence review", "Dated sources and open qualification questions"],
                ].map(([label, description]) => (
                  <div className="py-3.5" key={label}>
                    <dt className="text-sm font-semibold text-sky-200">{label}</dt>
                    <dd className="mt-0.5 text-sm text-slate-300">{description}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10 lg:py-20" aria-labelledby="report-deliverables">
        <h2 id="report-deliverables" className="text-3xl font-bold tracking-tight">What your report will include</h2>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {reportSections.map(({ title, description }) => (
            <article key={title} className="rounded-xl border border-slate-800 bg-slate-900 p-6">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-3 leading-relaxed text-slate-300">{description}</p>
            </article>
          ))}
        </div>
        <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3">
          <Link href="/pricing" className="font-medium text-sky-300 underline underline-offset-4">See proposed pilot pricing</Link>
          <Link href="/how-it-works" className="font-medium text-sky-300 underline underline-offset-4">How it works</Link>
        </div>
      </section>
    </>
  );
}
