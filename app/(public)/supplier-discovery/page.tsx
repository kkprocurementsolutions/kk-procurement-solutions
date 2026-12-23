import { reportDeliveryEstimate } from "@/src/procurement/report-delivery";
import { ExperienceLink } from "@/components/Experience";
import type { Metadata } from "next";
import Link from "next/link";
import { reportPriceLabel } from "@/src/procurement/report-pricing";
import ReportNotice from "@/components/ReportNotice";

export const metadata: Metadata = {
  title: "Supplier Discovery Report | $199 Sourcing Report",
  description: "Get a staff-reviewed supplier shortlist with source citations, fit and risk notes, and next steps. Submit your brief for review before paying $199.",
  alternates: { canonical: "/supplier-discovery" },
};

const samplePdf = "/samples/kk-sourcing-report-golf-caps.pdf";
const intake = "/portal?mode=signup";
const primaryButton = "inline-flex rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300";

const deliverables = [
  { title: "Supplier shortlist", description: "A comparison of candidates by product fit, manufacturing location, and relevant capabilities." },
  { title: "Fit and risk assessment", description: "A review against your must-have specifications, volumes, delivery needs, and any requirements agreed during intake." },
  { title: "Dated sources and evidence gaps", description: "Links to the supplier evidence we used, with clear notes on what still needs confirmation." },
  { title: "Recommended next steps", description: "Which suppliers to prioritize and what to ask for before requesting quotes, ordering samples, or qualifying a factory." },
];

const steps = [
  { title: "Submit your brief", description: "Tell us what you need made, the order quantities, where it needs to go, and any requirements suppliers must meet." },
  { title: "Review the scope, then pay", description: `We review your request and ask for clarification if needed. When checkout is available, scope approval lets you pay the one-time ${reportPriceLabel} fee in the portal.` },
  { title: "Download your report", description: "We research the agreed scope, review the findings, and publish your PDF in the customer portal." },
];

export default function SupplierDiscoveryPage() {
  return (
    <>
      <section className="border-b border-slate-800 bg-slate-950">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:px-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-24">
          <div>
            <p className="mb-4 font-semibold tracking-wide text-sky-300">Supplier Discovery Report</p>
            <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Find manufacturers that fit your requirements.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">
              Get a staff-reviewed shortlist of manufacturers for your product. See why each supplier made the list, what the sources support, and what to verify before you spend money on samples.
            </p>
            <p className="mt-6 text-slate-300">
              <strong className="mr-2 text-3xl font-bold text-white">{reportPriceLabel}</strong> one-time per approved brief
            </p>
            <p className="mt-2 text-slate-300">Estimated delivery is {reportDeliveryEstimate}.</p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href={intake} prefetch={false} className={primaryButton}>Submit a sourcing brief</Link>
              <a href={samplePdf} className="rounded-lg border border-slate-600 px-5 py-3 font-semibold text-slate-100 hover:border-sky-400">View sample PDF</a>
            </div>
            <ReportNotice />
          </div>

          <aside aria-labelledby="sample-title" className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-xl shadow-black/25">
            <div className="border-b border-slate-700 bg-slate-950/50 px-6 py-4 text-sm font-medium text-sky-200">Sample report</div>
            <div className="px-6 py-7 sm:px-8">
              <h2 id="sample-title" className="text-2xl font-semibold tracking-tight">Performance golf caps</h2>
              <p className="mt-3 leading-relaxed text-slate-300">
                An illustrative brief for 10,000 caps per SKU. See five supplier leads across Vietnam and Bangladesh, the sources behind the shortlist, and a plan for qualification.
              </p>
              <p className="mt-3 text-sm text-slate-300">The sample uses public research. No supplier quotes were obtained.</p>
              <a href={samplePdf} download className="mt-5 inline-flex font-semibold text-sky-300 underline underline-offset-4 hover:text-sky-100">Download the sample PDF</a>
            </div>
          </aside>
        </div>
      </section>
      <ExperienceLink page="report" />

      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10 lg:py-20" aria-labelledby="report-deliverables">
        <h2 id="report-deliverables" className="text-3xl font-bold tracking-tight">What’s included</h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {deliverables.map(({ title, description }) => (
            <article key={title} className="rounded-xl border border-slate-800 bg-slate-900 p-6">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-3 leading-relaxed text-slate-300">{description}</p>
            </article>
          ))}
        </div>
        <p className="mt-5 max-w-3xl text-sm leading-relaxed text-slate-300">
          The {reportPriceLabel} fee covers research and the PDF report. Supplier outreach, quotes, samples, factory audits, and negotiations require a separate agreement.
        </p>
      </section>

      <section className="border-y border-slate-800 bg-slate-950" aria-labelledby="report-process">
        <div className="mx-auto max-w-7xl px-6 py-14 md:px-10 lg:py-20">
          <h2 id="report-process" className="text-3xl font-bold tracking-tight">How it works</h2>
          <ol className="mt-7 grid list-decimal gap-6 pl-6 md:grid-cols-3 md:gap-10">
            {steps.map(({ title, description }) => (
              <li key={title} className="pl-1 marker:font-semibold marker:text-sky-300">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-300">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10 lg:py-20" aria-labelledby="delivery-terms">
        <h2 id="delivery-terms" className="text-3xl font-bold tracking-tight">Turnaround and refunds</h2>
        <dl className="mt-6 grid max-w-4xl gap-6 md:grid-cols-2">
          <div>
            <dt className="font-semibold">{reportDeliveryEstimate}</dt>
            <dd className="mt-2 leading-relaxed text-slate-300">We count Monday through Friday, starting the business day after approval. Please pay promptly so we can begin research and meet the estimate.</dd>
          </div>
          <div>
            <dt className="font-semibold">Full refund if no viable suppliers are found</dt>
            <dd className="mt-2 leading-relaxed text-slate-300">If we complete the agreed search and find no supplier with evidence that it appears to meet your must-have requirements, we’ll refund the full {reportPriceLabel} to your original payment method.</dd>
          </div>
        </dl>
        <Link href={intake} prefetch={false} className={`mt-8 ${primaryButton}`}>Submit a sourcing brief</Link>
        <p className="mt-4 text-sm text-slate-300">Review our <Link className="underline" href="/terms-of-service">terms</Link> and <Link className="underline" href="/privacy-policy">privacy policy</Link> before submitting.</p>
      </section>
    </>
  );
}
