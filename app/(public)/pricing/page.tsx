import { reportDeliveryEstimate } from "@/src/procurement/report-delivery";
import type { Metadata } from "next";
import Link from "next/link";
import { reportPriceLabel } from "@/src/procurement/report-pricing";
import ReportNotice from "@/components/ReportNotice";

export const metadata: Metadata = {
  title: "Procurement Service Pricing",
  description: "See one-time pricing for the KK Procurement Solutions Supplier Discovery Report and Procurement Savings Assessment.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Procurement service pricing</h1>
      <div className="mt-8 max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
        <h2 className="text-xl font-semibold">Supplier Discovery Report</h2>
        <p className="mt-3 text-3xl font-bold">{reportPriceLabel}</p>
        <p className="mt-2 text-sm text-slate-300">One payment per approved brief. No subscription.</p>
        <p className="mt-5 text-slate-300">Get a staff-reviewed PDF with a shortlist, fit and risk notes, dated sources, evidence gaps and next steps. Estimated delivery is {reportDeliveryEstimate}.</p>
        <p className="mt-4 text-slate-300">If we complete the agreed search and find no viable supplier leads, we refund the entire fee. Outreach, quotes, samples, audits and negotiation require a separate agreement.</p>
        <ReportNotice />
        <Link href="/supplier-discovery" className="mt-6 inline-block text-blue-300 underline">Explore the report and sample PDF</Link>
      </div>
      <div className="mt-8 max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
          <h2 className="text-xl font-semibold">Procurement Savings Assessment</h2>
          <p className="mt-3 text-3xl font-bold">$299</p>
          <p className="mt-2 text-sm text-slate-300">One payment per approved assessment. No subscription.</p>
          <p className="mt-5 text-slate-300">Review 6–12 months of purchase records for price gaps, priorities and a 90-day plan. Allow 5–10 business days after scope approval and payment. Savings are not guaranteed.</p>
          <Link href="/procurement-savings-assessment" className="mt-6 inline-block text-blue-300 underline">Explore the assessment and sample PDF</Link>
        </div>
      </section>
  );
}
