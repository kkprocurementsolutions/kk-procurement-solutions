import type { Metadata } from "next";
import { Suspense } from "react";
import { support } from "@/src/store/catalog";
import { OrderStatus } from "./status";

export const metadata: Metadata = { title: "Digital Product Order", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function OrderPage() {
  return <section className="bg-slate-100 px-6 py-16 text-slate-950">
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
    <h1 className="text-4xl font-bold">Your digital product order</h1>
    <Suspense fallback={<p className="mt-6">Checking your order…</p>}><OrderStatus /></Suspense>
    <p className="mt-8 text-sm text-slate-700">For download or payment assistance, email <a href={`mailto:${support}`} className="text-blue-800 underline">{support}</a>.</p>
    </div>
  </section>;
}
