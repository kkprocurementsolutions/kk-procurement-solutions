import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "AI Procurement Solutions",
  description: "Explore supplier discovery and upcoming sourcing intelligence tools for small and midsize businesses.",
  alternates: { canonical: "/ai-procurement" },
};

const plannedServices = [
  ["RFQ Management", "Prepare specification packages and compare incoming supplier quotations."],
  ["Cost and Landed Cost Analysis", "Model costs across quotes, freight, tooling and duties."],
  ["Spend Analysis", "Identify sourcing opportunities in authorized purchasing data."],
  ["Supplier Risk Intelligence", "Review public risk indicators and supporting evidence."],
  ["Market and Tariff Intelligence", "Follow trade policy and sourcing market developments."],
];

export default function AIProcurementPage() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20 md:px-10">
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
        Your AI-Powered Procurement Department
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
        Our team uses AI-assisted research to identify manufacturers. A staff reviewer checks the sources, explains risks and flags missing information in your Supplier Discovery Report.
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link href="/supplier-discovery" className="rounded-xl bg-blue-500 px-5 py-3 font-semibold text-white hover:bg-blue-600">
          Explore supplier discovery
        </Link>
        <Link href="/contact" className="rounded-xl border border-slate-700 px-5 py-3 font-semibold hover:border-blue-400">
          Discuss a project
        </Link>
      </div>

      <h2 className="mt-16 text-2xl font-bold">Planned tools beyond the report</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plannedServices.map(([name, description]) => (
          <li key={name} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="font-semibold">{name}</h3>
            <p className="mt-2 text-sm text-slate-300">{description}</p>
          </li>
        ))}
      </ul>
      <Link href="/tools/landed-cost-calculator" className="mt-6 inline-block text-blue-300 underline">
        Try the existing landed cost calculator
      </Link>
    </section>
  );
}
