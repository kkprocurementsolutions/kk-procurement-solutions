import { reportDeliveryEstimate } from "@/src/procurement/report-delivery";
import type { Metadata } from "next";
import ReportNotice from "@/components/ReportNotice";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How Supplier Discovery Works",
  description: "See the supplier discovery process from requirements through report delivery.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20">
      <p className="font-medium text-blue-300">Supplier Discovery Report</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">How supplier discovery works</h1>
      <ol className="mt-8 list-decimal space-y-5 pl-6 text-slate-300">
        <li><strong className="text-white">Define the requirements.</strong> Share the product, volume, geography and required certifications. Review your request and resolve any open questions.</li>
        <li><strong className="text-white">Agree on scope.</strong> We review your brief and ask for clarification if needed. Payment is due only after approval when checkout is available.</li>
        <li><strong className="text-white">Receive a staff review.</strong> We research manufacturers, check dated sources and flag risks and unknowns. Expect your report {reportDeliveryEstimate}.</li>
        <li><strong className="text-white">Use your sourcing report.</strong> Download the PDF in your private workspace. Your team makes final supplier and purchasing decisions.</li>
      </ol>
      <ReportNotice />
      <Link href="/supplier-discovery" className="mt-8 inline-block text-blue-300 underline">See pricing, refund terms and a sample PDF</Link>
    </section>
  );
}
