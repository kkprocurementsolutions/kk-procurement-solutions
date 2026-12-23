import type { Metadata } from "next";
import Link from "next/link";
import { experience, Experience } from "@/components/Experience";
import { reportPriceLabel } from "@/src/procurement/report-pricing";

const { years, savings, spend, negotiatedTerm } = experience;
const title = "About our procurement consulting team";
const description = `Meet KK Procurement Solutions. Our team brings ${years} years of procurement experience, ${spend} in spend managed, and ${savings} in career cost savings.`;
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About KK Procurement Solutions",
    description,
    url: "/about",
    type: "website",
  },
};
const areas = [
  [
    "Supplier discovery",
    "We turn product requirements into a shortlist of manufacturers and flag what still needs verification before you request quotes.",
  ],
  [
    "Cost reduction",
    "We compare invoices, order volumes, and specifications to find opportunities to reduce costs without compromising quality.",
  ],
  [
    "Global sourcing and tariffs",
    "We compare manufacturing locations, freight, duties, and lead times to see how tariff changes affect the total cost of each option.",
  ],
  [
    "Supplier negotiations",
    "We use competing offers and purchase history to prepare specific requests on price, minimum orders, and delivery commitments.",
  ],
  [
    "Working capital",
    `Our team has negotiated supplier payment terms of Net ${negotiatedTerm}. We weigh that flexibility against price and other terms.`,
  ],
  [
    "Supply continuity",
    "We look for critical parts that depend on a single factory and help you decide when to qualify a backup source.",
  ],
];
const options = [
  [
    "Get a Sourcing Report",
    `For ${reportPriceLabel}, receive a staff-reviewed supplier shortlist for one product, with dated sources, risks, and next steps.`,
    "/supplier-discovery",
  ],
  [
    "Discuss a custom project",
    "We scope sourcing and cost reduction projects around your objectives. Fees can be fixed or based on an agreed percentage of verified savings.",
    "/contact",
  ],
  [
    "Explore ongoing support",
    "Add purchasing capacity for recurring supplier reviews, negotiations, and sourcing decisions.",
    "/managed-sourcing-partnerships",
  ],
];
const wrap = "mx-auto max-w-6xl px-6 py-16 md:py-20";
const heading = "text-3xl font-bold tracking-tight md:text-4xl";
const action =
  "inline-block rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500";
export default function AboutPage() {
  return (
    <main className="bg-slate-950 text-white">
      <section className={wrap}>
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">
          About KK Procurement Solutions
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-bold tracking-tight md:text-6xl">
          Procurement expertise built on experience.
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-300">
          We help manufacturers and product companies find suppliers, negotiate
          terms, and control purchasing costs. Whether you’re buying your first
          production run or reviewing an established supply base, we bring
          hands-on purchasing experience and AI-assisted research to your
          decision.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link className={action} href="/contact">
            Discuss your procurement needs
          </Link>
          <Link className="text-sky-300 hover:underline" href="/services">
            Explore our services →
          </Link>
        </div>
      </section>
      <Experience about />
      <section className={wrap}>
        <h2 className={heading}>Where we help</h2>
        <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {areas.map(([label, copy]) => (
            <div key={label} className="border-t border-slate-800 pt-5">
              <h3 className="text-xl font-semibold">{label}</h3>
              <p className="mt-2 leading-7 text-slate-300">{copy}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-slate-900/70">
        <div className={wrap + " grid items-center gap-10 md:grid-cols-2"}>
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-blue-400">
              Illustrative example
            </p>
            <h2 className={heading}>
              What would a 5% reduction mean for a manufacturer?
            </h2>
            <p className="mt-5 leading-7 text-slate-300">
              On $5 million in annual purchases, a 5% reduction saves $250,000.
              At a 10% incremental profit margin, it would take $2.5 million in
              additional sales to generate the same profit.
            </p>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Assumes unchanged volume and no implementation costs. Actual
              results vary.
            </p>
          </div>
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">
              Potential annual savings on $5 million of purchases
            </caption>
            <thead>
              <tr>
                <th className="pb-3">Cost reduction</th>
                <th className="pb-3 text-right">Annual savings</th>
              </tr>
            </thead>
            <tbody>
              {[2, 5, 8, 10].map((rate) => (
                <tr
                  key={rate}
                  className={
                    rate === 5
                      ? "border-t border-slate-700 text-sky-300 font-bold"
                      : "border-t border-slate-700"
                  }
                >
                  <th className="py-3 font-medium">{rate}%</th>
                  <td className="text-right">
                    ${((5000000 * rate) / 100).toLocaleString("en-US")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={wrap}>
        <h2 className={heading}>How we use AI in procurement</h2>
        <p className="mt-5 max-w-3xl leading-7 text-slate-300">
          We use AI to assist with supplier research. Our team checks sources,
          flags gaps, and reviews recommendations before delivery.
        </p>
        <p className="mt-4 max-w-3xl leading-7 text-slate-300">
          We’re building a proprietary AI procurement team to coordinate
          projects, research markets, assess supplier risk, prepare quote
          requests, compare costs, and support negotiations. Our goal is to make
          the capabilities of a dedicated procurement department accessible to
          smaller businesses while keeping people responsible for quality and
          approvals.
        </p>
      </section>
      <section className={wrap + " border-t border-slate-800"}>
        <h2 className={heading}>Choose the support you need</h2>
        <div className="my-8 grid gap-7 lg:grid-cols-3">
          {options.map(([label, copy, href]) => (
            <div key={href}>
              <h3>
                <Link
                  className="font-semibold text-sky-300 hover:underline"
                  href={href}
                >
                  {label} →
                </Link>
              </h3>
              <p className="mt-3 leading-7 text-slate-300">{copy}</p>
            </div>
          ))}
        </div>
        <Link href="/contact" className={action}>
          Talk to us about your project
        </Link>
      </section>
    </main>
  );
}
