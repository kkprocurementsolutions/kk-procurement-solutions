import Link from "next/link";

export function HealthInvite() {
  return (
    <aside className="mx-auto my-8 flex max-w-6xl flex-wrap items-center justify-between gap-5 rounded-2xl border border-teal-700 bg-slate-900 p-6 text-white">
      <div className="max-w-xl">
        <h2 className="text-2xl font-bold">Free Procurement Health Score</h2>
        <p className="mt-2 leading-7 text-slate-200">
          Where could your purchasing process improve? Answer 10 questions to
          get a score out of 100 and practical next steps in about three
          minutes. No email required.
        </p>
      </div>
      <Link
        href="/procurement-health-score"
        className="rounded-lg bg-teal-300 px-5 py-3 font-semibold text-slate-950 hover:bg-teal-200"
      >
        Get my free score →
      </Link>
    </aside>
  );
}
