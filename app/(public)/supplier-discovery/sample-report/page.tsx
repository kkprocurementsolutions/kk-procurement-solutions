import type { Metadata } from "next";
import Link from "next/link";
import { sampleBrief, sampleCandidates, sampleFactorLabels, sampleResearchDate } from "@/src/procurement/sample-report";

export const metadata: Metadata = {
  title: "Sample Supplier Discovery Report",
  alternates: { canonical: "/supplier-discovery/sample-report" },
  description: "A sample supplier comparison with source links and verification questions for die-cast aluminum enclosures.",
};

export default function SampleReportPage() {
  return (
    <article className="mx-auto max-w-6xl px-6 py-12 md:px-10 md:py-16 print:text-black">
      <Link href="/supplier-discovery" className="text-sm font-medium text-sky-300 hover:underline print:hidden">← Supplier discovery</Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-5 border-b border-slate-800 pb-7">
        <div>
          <p className="text-sm font-semibold text-sky-300 print:text-black">Sample report · Public catalog research</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{sampleBrief.product}</h1>
          <p className="mt-4 text-slate-300 print:text-black">Illustrative request. Sources reviewed <time dateTime={sampleResearchDate}>December 7, 2026</time>.</p>
        </div>
        <a href="/supplier-discovery/sample-report/csv" download className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 print:hidden">Download comparison CSV</a>
      </div>

      <section aria-labelledby="sample-brief" className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7 print:bg-white">
        <h2 id="sample-brief" className="text-xl font-semibold">Sourcing brief</h2>
        <dl className="mt-4 grid gap-5 sm:grid-cols-[1fr_1fr_2fr]">
          <div><dt className="text-sm text-slate-400 print:text-black">Annual volume</dt><dd className="mt-1 font-medium">{sampleBrief.volume}</dd></div>
          <div><dt className="text-sm text-slate-400 print:text-black">Delivery</dt><dd className="mt-1 font-medium">{sampleBrief.delivery}</dd></div>
          <div><dt className="text-sm text-slate-400 print:text-black">Requirements</dt><dd className="mt-1">{sampleBrief.requirements}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="sample-findings" className="mt-10 max-w-4xl">
        <h2 id="sample-findings" className="text-2xl font-bold tracking-tight">What the research supports</h2>
        <p className="mt-3 leading-relaxed text-slate-300 print:text-black">Five catalog candidates meet the published material and ingress screening criteria. Start by checking fit against the exact internal dimensions. If the enclosure needs cutouts, check machining capability and the ingress rating of the finished configuration before comparing delivered quotes.</p>
        <p className="mt-3 leading-relaxed text-slate-300 print:text-black">The comparison uses supplier catalogs and technical pages. Published ratings and capabilities are supplier-reported. Factory origin, current pricing, delivered lead times, and SKU-specific approvals still require confirmation.</p>
      </section>

      <section aria-labelledby="sample-shortlist" className="mt-10">
        <h2 id="sample-shortlist" className="text-2xl font-bold tracking-tight">Supplier shortlist</h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-300 print:text-black">
          Fit is scored only on assessed factors. Coverage shows the share of scoring weight backed by an assessment. A rating of 100 means the cited source supports the sample screening criterion. A rating of 75 indicates partial evidence. These scores are preliminary and depend on the final SKU and specifications.
        </p>
        <ul className="mt-6 space-y-4">
          {sampleCandidates.map(({ name, series, sources, fit, verify }) => (
            <li key={name} className="rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7 print:break-inside-avoid print:bg-white">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold">{name}</h3>
                  <p className="mt-1 text-sm text-slate-300 print:text-black">{series}</p>
                </div>
                <p className="self-start rounded-lg border border-slate-700 px-3 py-2 text-sm"><strong>{fit.score}/100 fit</strong><span className="ml-2 text-slate-300 print:text-black">{fit.evidenceCoverage}% assessed</span></p>
              </div>
              <dl className="mt-5 space-y-3">
                {fit.factors.map((factor) => factor.rating !== null && (
                  <div key={factor.factor}>
                    <dt className="text-sm font-semibold">{sampleFactorLabels[factor.factor]} · {factor.rating}/100 · weight {factor.weight}%</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-slate-300 print:text-black">
                      {factor.rationale}{" "}
                      {sources.filter(({ id }) => factor.sourceIds.includes(id)).map(({ id, url, title }) => (
                        <a key={id} href={url} className="mr-2 text-sky-300 underline underline-offset-4 print:text-black">{title}</a>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-slate-300 print:text-black">
                <strong className="text-white print:text-black">Unknown:</strong> {fit.factors.filter(({ rating }) => rating === null).map(({ factor }) => sampleFactorLabels[factor]).join(", ")}.
              </p>
              <p className="mt-2 text-sm text-slate-300 print:text-black"><strong className="text-white print:text-black">Verify next:</strong> {verify}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="sample-qualification" className="mt-10 max-w-4xl">
        <h2 id="sample-qualification" className="text-2xl font-bold tracking-tight">Qualification plan</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 leading-relaxed text-slate-300 print:text-black">
          <li>Confirm internal clearance, gland and connector cutouts, mounting method, finish, and the ingress rating required after assembly.</li>
          <li>Compare catalog parts with regional machining support first. Confirm the casting country, ship-from location, and modification site for each quote.</li>
          <li>Request sample and 100-unit pricing, machining fees, delivery terms to Chicago, and a current drawing. Verify the exact configuration with a sample before ordering.</li>
        </ol>
      </section>
    </article>
  );
}
