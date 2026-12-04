import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How Supplier Discovery Works",
  description: "See the planned supplier discovery process from requirements through report delivery.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20">
      <p className="font-medium text-blue-300">In development</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">How supplier discovery works</h1>
      <ol className="mt-8 list-decimal space-y-5 pl-6 text-slate-300">
        <li><strong className="text-white">Define the requirements.</strong> Share the product, volume, geography and required certifications. Review your request and resolve any open questions.</li>
        <li><strong className="text-white">Research supplier candidates.</strong> Research uses approved public and licensed sources to find manufacturers and document evidence, fit and risk indicators.</li>
        <li><strong className="text-white">Review the findings.</strong> Quality checks flag unsupported claims and surface remaining verification questions before publication.</li>
        <li><strong className="text-white">Use your sourcing report.</strong> Review the shortlist online and export a PDF and comparison CSV. Your team makes final supplier and purchasing decisions.</li>
      </ol>
      <Link href="/contact" className="mt-8 inline-block text-blue-300 underline">Request a demo</Link>
    </section>
  );
}
