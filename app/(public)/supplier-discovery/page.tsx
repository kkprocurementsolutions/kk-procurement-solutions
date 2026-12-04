import type { Metadata } from "next";
import Link from "next/link";
import { portalConfig } from "@/src/procurement/portal-config";

export const metadata: Metadata = {
  title: "Supplier Discovery & Sourcing Intelligence",
  description: "Learn about KK Procurement Solutions’ planned evidence-based supplier discovery reports.",
  alternates: { canonical: "/supplier-discovery" },
};

export default function SupplierDiscoveryPage() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-20">
      <p className="font-medium text-blue-300">In development</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
        Supplier Discovery &amp; Sourcing Intelligence
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
        Build a shortlist around your product requirements, target regions and production volumes.
        Each report will show the sources behind candidate findings and the questions to resolve before supplier qualification.
      </p>
      <h2 className="mt-10 text-2xl font-semibold">What the report will include</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-300">
        <li>Sourcing objectives, recommended regions and research methodology</li>
        <li>Candidate websites, locations, manufacturing evidence and public business contacts</li>
        <li>Certification evidence, risk indicators, fit factors and sourcing gaps</li>
        <li>Dated citations, verification questions and recommended next steps</li>
      </ul>
      <div className="mt-8 flex flex-wrap gap-6">
        <Link href="/how-it-works" className="text-blue-300 underline">How it works</Link>
        <Link href="/pricing" className="text-blue-300 underline">Planned pricing</Link>
        <Link href="/contact" className="text-blue-300 underline">Discuss your sourcing needs</Link>
        {portalConfig() && (
          <Link href="/portal" prefetch={false} className="text-blue-300 underline">Customer portal</Link>
        )}
      </div>
    </section>
  );
}
