import type { Metadata } from "next";
import Link from "next/link";
import { support, termsVersion } from "@/src/store/catalog";

export const metadata: Metadata = { title: "Digital Product License and Refund Policy", alternates: { canonical: "/products/policies" } };

export default function Policies() {
  return <section className="bg-slate-100 text-slate-900">
    <article className="mx-auto max-w-3xl space-y-5 px-6 py-16 leading-7">
    <Link href="/tools" className="text-blue-800 underline">Tools</Link>
    <h1 className="text-4xl font-bold text-slate-950">Digital product license and refund policy</h1>
    <p>Policy version {termsVersion}.</p>
    <h2 className="text-2xl font-bold text-slate-950">Commercial end-user license</h2>
    <p>KK Procurement Solutions grants the purchaser a perpetual, nonexclusive license to use and adapt the purchased files for internal business purposes within one legal entity. Your employees and contractors may use working copies solely for that entity’s internal work. You may share your own results with business partners. Reselling, sublicensing, publishing or distributing the workbook, formulas or guide as a template is prohibited. KK Procurement Solutions retains ownership of the original files.</p>
    <h2 className="text-2xl font-bold text-slate-950">Digital delivery and refunds</h2>
    <p>After payment verification, you can download your ZIP from the confirmation page or the link emailed to you for 30 days. Keep your confirmation and save a local backup. Contact support with the order reference if a file is inaccessible, materially defective or purchased twice. Refund and cancellation rights provided by applicable law apply. A full refund ends the license and disables future downloads. A partial refund leaves access in place. Downloads are suspended if a payment dispute is opened.</p>
    <h2 className="text-2xl font-bold text-slate-950">Model limitations and support</h2>
    <p>Workbook estimates reflect your inputs and are for business planning. Validate financial assumptions, exchange rates, customs valuation and duty obligations independently. For access or billing assistance, email <a className="text-blue-800 underline" href={`mailto:${support}`}>{support}</a>.</p>
  </article>
  </section>;
}
