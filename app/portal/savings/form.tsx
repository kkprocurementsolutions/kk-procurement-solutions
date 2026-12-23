"use client";
import { useActionState, useState } from "react";
import { save } from "./actions";
import { example, header, type Brief } from "@/src/procurement/savings";
const input =
  "block mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-white";
export function SavingsForm({
  sample,
  org,
  id,
  revision,
  initial,
}: {
  sample: boolean;
  org: string;
  id: string | null;
  revision: number;
  initial?: Brief;
}) {
  const [message, action, pending] = useActionState(
    save.bind(null, org, id, revision),
    "",
  );
  const [fields, change] = useState({
    start: initial?.start ?? "",
    end: initial?.end ?? "",
    goal: initial?.goal ?? "",
    constraints: initial?.constraints ?? "",
  });
  const [csv, set] = useState(initial?.csv ?? "");
  const [fileError, warn] = useState("");
  return (
    <form
      action={action}
      className="mt-6 grid gap-5 rounded-xl border border-slate-700 bg-slate-900 p-5"
    >
      <h2 className="text-xl font-bold">1. Define your review period</h2>
      <p>
        Include 6–12 consecutive months.{" "}
        {sample
          ? "Use fictional data only."
          : "Only include purchase data you are authorized to share. Use supplier codes."}{" "}
        Leave out personal information, bank details, contracts, and real
        supplier names.
      </p>
      {!sample && <p>Saving stores your coded purchase rows in the portal for KK staff review. See our <a href="/privacy-policy" className="underline">privacy policy</a> for retention and deletion requests.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {(["start", "end"] as const).map((k) => (
          <label key={k}>
            {k === "start" ? "First month" : "Last month"}
            <input
              type="month"
              name={k}
              required
              value={fields[k]}
              onChange={(e) => change({ ...fields, [k]: e.target.value })}
              className={input}
            />
          </label>
        ))}
      </div>
      <label>
        Where would you like to reduce costs?
        <textarea
          required
          minLength={10}
          maxLength={600}
          name="goal"
          value={fields["goal"]}
          onChange={(e) => change({ ...fields, ["goal"]: e.target.value })}
          className={input}
          placeholder="Compare prices for hinges and cartons across suppliers."
        />
      </label>
      <label>
        Constraints (optional)
        <textarea
          name="constraints"
          maxLength={600}
          value={fields["constraints"]}
          onChange={(e) =>
            change({ ...fields, ["constraints"]: e.target.value })
          }
          className={input}
          placeholder="Keep a second source for critical hinges."
        />
      </label>
      <h2 className="text-xl font-bold">2. Add purchases in USD</h2>
      <p>
        One row per item and supplier price. Use consistent codes and units,
        whole quantities, and prices with up to two decimals. Enter freight
        separately only if excluded from unit prices. Maximum 1,000 rows.
      </p>
      {sample && (
        <p className="text-sm text-slate-300">
          The four example rows cover $348,000 in hinges and cartons from the $2
          million furniture sample. They exclude upholstery and freight.
        </p>
      )}
      <div className="flex flex-wrap gap-5 text-sky-300">
        <a
          download="kk-savings-template.csv"
          href={
            "data:text/csv;charset=utf-8," + encodeURIComponent(header + "\n")
          }
        >
          Download CSV template
        </a>
        {sample && (
          <button
            type="button"
            disabled={!!csv}
            className="disabled:opacity-50"
            onClick={() => {
              warn("");
              set(example);
            }}
          >
            Use four fictional sample rows
          </button>
        )}
      </div>
      <label>
        Import CSV (replaces the rows below)
        <input
          type="file"
          accept=".csv"
          className={input}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            warn("Reading file…");
            try {
              if (f.size > 150000 || !f.name.toLowerCase().endsWith(".csv"))
                throw Error();
              set(await f.text());
              warn("");
            } catch {
              warn("Select a CSV up to 150 KB or paste the rows below.");
            } finally {
              e.target.value = "";
            }
          }}
        />
      </label>
      {fileError && <p role="alert">{fileError}</p>}
      <label>
        Review or paste CSV data
        <textarea
          className={input + " font-mono text-sm"}
          name="csv"
          rows={6}
          required
          value={csv}
          placeholder={header}
          onChange={(e) => {
            set(e.target.value);
            warn("");
          }}
        />
      </label>
      <p>
        Only the form and purchase rows are saved. The original file stays on
        your device.
      </p>
      {message && (
        <p role="alert" className="text-amber-200">
          {message}
        </p>
      )}
      <button
        disabled={pending || !!fileError}
        className="rounded-lg bg-teal-700 p-3 font-semibold"
      >
        {pending ? "Saving…" : "Save draft and review"}
      </button>
    </form>
  );
}
