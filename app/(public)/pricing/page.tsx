import type { Metadata } from "next";
import Link from "next/link";
import { reportPriceLabel } from "@/src/procurement/report-pricing";
import ReportNotice from "@/components/ReportNotice";

export const metadata: Metadata = {
  title: "Supplier Discovery Pricing",
  description: "See one-time pricing for the KK Procurement Solutions supplier discovery report.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Supplier discovery pricing</h1>
      <div className="mt-8 max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
        <h2 className="text-xl font-semibold">Supplier Discovery Report</h2>
        <p className="mt-3 text-3xl font-bold">{reportPriceLabel}</p>
        <p className="mt-2 text-sm text-slate-300">One payment per approved brief. No subscription.</p>
        <p className="mt-5 text-slate-300">Get a staff-reviewed PDF with a shortlist, fit and risk notes, dated sources, evidence gaps and next steps. Estimated delivery is 5–10 days after approval and payment.</p>
        <p className="mt-4 text-slate-300">If we complete the agreed search and find no viable supplier leads, we refund the entire fee. Outreach, quotes, samples, audits and negotiation require a separate agreement.</p>
        <ReportNotice />
        <Link href="/supplier-discovery" className="mt-6 inline-block text-blue-300 underline">Explore the report and sample PDF</Link>
      </div>
    </section>
  );
}
