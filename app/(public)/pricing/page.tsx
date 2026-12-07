import type { Metadata } from "next";
import Link from "next/link";
import { reportPriceLabel } from "@/src/procurement/report-pricing";

export const metadata: Metadata = {
  title: "Supplier Discovery Pricing",
  description: "See planned pricing for the KK Procurement Solutions supplier discovery report.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Supplier discovery pricing</h1>
      <div className="mt-8 max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
        <h2 className="text-xl font-semibold">Supplier Discovery Report</h2>
        <p className="mt-3 text-3xl font-bold">{reportPriceLabel}</p>
        <p className="mt-2 text-sm text-slate-300">Proposed one-time pricing. Checkout will open after the pilot.</p>
        <p className="mt-5 text-slate-300">Includes an evidence-linked shortlist, fit factors and verification questions for one sourcing request.</p>
        <Link href="/contact" className="mt-6 inline-block text-blue-300 underline">Ask about the pilot</Link>
      </div>
    </section>
  );
}
