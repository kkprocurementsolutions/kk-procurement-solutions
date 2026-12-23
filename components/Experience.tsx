import Link from "next/link";

export const experience = {
  years: "15+",
  savings: "$13.7M",
  spend: "$280M+",
  negotiatedTerm: 180,
};

const { years, savings, spend, negotiatedTerm } = experience;
const metrics = [
  [years, "Years in procurement"],
  [savings, "Cumulative cost savings"],
  [spend, "Cumulative spend managed"],
  [`Net ${negotiatedTerm}`, "Supplier payment terms secured"],
];

export function Experience({ about = false }: { about?: boolean }) {
  return (
    <section className="border-y border-slate-800 bg-slate-900/60">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">
          Procurement experience
        </p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">
          {about ? "Our track record" : "Real experience. Measurable results."}
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-slate-300">
          Our team has managed domestic and international purchasing, negotiated
          supplier agreements, and reduced costs across materials, components,
          and packaging.
        </p>
        <dl className="my-8 grid grid-cols-2 gap-x-4 gap-y-7 lg:grid-cols-4">
          {metrics.map(([value, label]) => (
            <div
              key={label}
              className="flex flex-col-reverse justify-end gap-2 border-t border-blue-500/50 pt-5"
            >
              <dt className="text-sm leading-5 text-slate-200 sm:text-base">
                {label}
              </dt>
              <dd className="text-2xl font-bold tracking-tight text-blue-400 min-[380px]:text-3xl sm:text-4xl xl:text-5xl">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="max-w-3xl text-sm leading-6 text-slate-400">
          These figures cover our team’s professional experience, including work
          before KK Procurement Solutions was founded. Results vary by project.
        </p>
        {!about && (
          <Link
            className="mt-5 inline-block font-semibold text-sky-300 hover:underline"
            href="/about"
          >
            Learn about our experience →
          </Link>
        )}
      </div>
    </section>
  );
}

export function ExperienceLink({
  page,
}: {
  page: "contact" | "report" | "assessment";
}) {
  const lines = {
    contact: `Put ${years} years of procurement experience to work for your business.`,
    report: `Our team brings ${years} years of procurement experience and ${spend} in cumulative spend managed to supplier research.`,
    assessment: `Our team’s career experience includes ${savings} in cumulative procurement savings.`,
  };
  return (
    <p className="mx-auto max-w-6xl px-6 py-6 text-base leading-7">
      {lines[page]}{" "}
      <Link
        href="/about"
        className="font-semibold underline underline-offset-4"
      >
        Explore our background
      </Link>
    </p>
  );
}
