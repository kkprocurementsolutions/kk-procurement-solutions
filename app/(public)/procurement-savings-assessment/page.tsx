import { assessmentMetadata, eligible } from "@/src/seo/public";
import { ExperienceLink } from "@/components/Experience";
import { AssessmentTerms } from "@/app/portal/savings/terms";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  savingsSandbox,
  savingsReview,
  savingsIntakeTable,
  savingsCheckoutEnabled,
} from "@/src/procurement/portal-config";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return assessmentMetadata(eligible(savingsIntakeTable()));
}
const sample = "/samples/kk-savings-assessment-furniture.pdf";
const button =
  "inline-block rounded-lg bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800";
export default function Page() {
  const sandbox = savingsSandbox();
  const intake = !!savingsIntakeTable();
  if (!intake && !savingsReview()) notFound();
  return (
    <main className="bg-white text-slate-950">
      <div className="bg-amber-100 p-2 text-center text-sm">
        {sandbox
          ? "Sandbox preview · Fictional data only · No live payments"
          : !intake
            ? "Preview · Intake and checkout are closed"
            : savingsCheckoutEnabled()
              ? "Staff review before payment"
              : "Scope review only · Checkout closed"}
      </div>
      <section className="bg-slate-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-teal-300">
              Procurement Savings Assessment
            </p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-6xl">
              Where could your business spend less?
            </h1>
            <p className="my-6 text-lg leading-8 text-slate-200">
              We review your purchasing records, identify price gaps, and rank
              savings opportunities by value, effort, and confidence.
            </p>
            <p className="mb-5 text-xl font-semibold">
              $299 once · Scope review before payment
            </p>
            <p className="mb-5 text-slate-200">
              Prepare a CSV with 6–12 consecutive months of purchases in USD, up to 1,000 rows. Use supplier codes. Your PDF and 90-day plan take 5–10 business days after approval and payment. Savings aren’t guaranteed.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                className={button}
                href={intake ? "/portal/workspace" : sample}
              >
                {intake ? "Open workspace for scope review →" : "View sample PDF →"}
              </Link>
              {intake && (
                <a className="underline underline-offset-4" href={sample}>
                  View sample PDF
                </a>
              )}
            </div>
            {intake && (
              <p className="mt-4 text-sm text-slate-300">
                Sign in or{" "}
                <Link className="underline" href="/portal?mode=signup">
                  create an account
                </Link>
                , then choose Savings Assessment in your workspace.
              </p>
            )}
          </div>
          <article className="rounded-2xl bg-white p-7 text-slate-900 shadow-xl">
            <p className="text-sm font-bold text-teal-800">
              Fictional example · Furniture manufacturer
            </p>
            <h2 className="mt-3 text-3xl font-bold">$65,000 to investigate</h2>
            <p className="mt-2 text-slate-600">
              $2 million in purchases across 85 suppliers
            </p>
            {[
              ["Upholstery", 25],
              ["Hardware", 18],
              ["Packaging", 12],
              ["Freight", 10],
            ].map(([label, n]) => (
              <div key={label} className="mt-4">
                <div className="flex justify-between font-medium">
                  <span>{label}</span>
                  <span>${n},000</span>
                </div>
                <div className="mt-1 h-2 rounded bg-slate-100">
                  <div
                    className="h-full rounded bg-teal-700"
                    style={{ width: Number(n) * 4 + "%" }}
                  />
                </div>
              </div>
            ))}
            <p className="mt-6 text-sm leading-6 text-slate-600">
              Price differences account for $30,000. The other $35,000 depends
              on operational trials. All figures are illustrative.
            </p>
            <a
              className="mt-4 inline-block font-bold text-teal-800 underline"
              href={sample}
            >
              Read the seven-page assessment →
            </a>
          </article>
        </div>
      </section>
      <ExperienceLink page="assessment" />
      <section className="mx-auto max-w-6xl px-6 py-14">
        <h2 className="text-3xl font-bold">
          From purchase records to a 90-day plan
        </h2>
        <div className="my-8 grid gap-8 md:grid-cols-3">
          {[
            [
              "1. Prepare your data",
              "Share 6–12 months of purchases using our CSV template. Include category, supplier code, item, unit, quantity, and unit price.",
            ],
            [
              "2. Confirm the scope",
              "We check the data and agree on what we can compare before you pay. We’ll ask for clarification if key details are missing.",
            ],
            [
              "3. Prioritize your next steps",
              "Your PDF includes a spend breakdown, supplier consolidation options, and a scorecard showing which estimates to verify first.",
            ],
          ].map(([title, text]) => (
            <div key={title}>
              <h3 className="text-xl font-bold text-teal-800">{title}</h3>
              <p className="mt-3 leading-7 text-slate-700">{text}</p>
            </div>
          ))}
        </div>
        <AssessmentTerms sample={sandbox} />
        <p className="mb-6 max-w-3xl leading-7">
          Savings depend on your data and supplier terms. We can’t guarantee a
          reduction. Outreach, negotiations, and implementation require a
          separate agreement.
        </p>
        <Link className={button} href={intake ? "/portal/workspace" : sample}>
          {intake ? "Open workspace for scope review →" : "View sample PDF →"}
        </Link>
      </section>
    </main>
  );
}
