"use client";

import { useActionState, useMemo } from "react";
import { quoteFields } from "@/src/procurement/cost-analysis";
import { reviewCosts } from "./cost-actions";

export function CostForm({ orderId, responses }: {
  orderId: string;
  responses: { id: string; name: string; text: string }[];
}) {
  const action = useMemo(() => reviewCosts.bind(null, orderId), [orderId]);
  const [state, submit, pending] = useActionState(action, {});
  const field = "w-full rounded-lg border border-slate-600 bg-slate-950 p-2";
  const button = "justify-self-start rounded-lg bg-sky-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60";

  return (
    <section className="mt-7 grid max-w-5xl gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm">
      <h2 className="text-xl font-semibold">Cost Analysis</h2>
      {state.message && <p role="status" className="text-sky-200">{state.message}</p>}
      {responses.length < 2 ? <p>Record responses from two cited suppliers to compare costs.</p> : state.comparison && state.selections ? (
        <form action={submit} className="grid gap-4">
          <h3 className="font-semibold">Quality Control review</h3>
          <p>Confirm both quotes cover the same specifications and quantity. Check the breakdown against the recorded responses and confirm that estimated charges are complete and counted once.</p>
          <pre className="whitespace-pre-wrap break-words font-sans text-slate-200">{state.comparison}</pre>
          <input type="hidden" name="quantity" value={state.quantity} />
          <input type="hidden" name="approval" value={state.approval} />
          {state.selections.map(({ rfqId, quote }, index) => (
            <div key={rfqId}>
              <input type="hidden" name={`rfq-${index}`} value={rfqId} />
              {quoteFields.map(([name]) => <input key={name} type="hidden" name={`${name}-${index}`} value={quote[name]} />)}
            </div>
          ))}
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirmed" required /> I reviewed the quotes, verified the estimates and approved the comparison for the customer.
          </label>
          <button disabled={pending} className={button}>Approve and publish updated PDF</button>
        </form>
      ) : (
        <>
          <details>
            <summary className="cursor-pointer font-semibold">Recorded supplier responses</summary>
            {responses.map(({ id, name, text }) => (
              <div key={id} className="mt-3 whitespace-pre-wrap break-words">
                <h3 className="font-semibold">{name}</h3><p>{text}</p>
              </div>
            ))}
          </details>
          <form action={submit} className="grid gap-4">
            <label className="grid max-w-xs gap-1">Units per SKU
              <input name="quantity" inputMode="numeric" required className={field} />
            </label>
            <p>Enter USD for both quotes. Use zero only when a charge is known to be zero or already included.</p>
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1].map((index) => (
                <fieldset key={index} className="grid gap-3 rounded-lg border border-slate-700 p-3">
                  <legend className="px-2 font-semibold">Quote {index + 1}</legend>
                  <label className="grid gap-1">Supplier response
                    <select name={`rfq-${index}`} defaultValue="" required className={field}>
                      <option value="" disabled>Select a supplier</option>
                      {responses.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                  </label>
                  {quoteFields.map(([name, label]) => (
                    <label key={name} className="grid gap-1">{label}
                      <input name={`${name}-${index}`} required inputMode={name === "terms" ? "text" : "decimal"} maxLength={name === "terms" ? 300 : 10} className={field} />
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            <button disabled={pending} className={button}>Compare quotes for Quality Control</button>
          </form>
        </>
      )}
    </section>
  );
}
