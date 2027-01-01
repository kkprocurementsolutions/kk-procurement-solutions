"use client";
import { useState } from "react";
import { indicators, flag, change, type Series } from "@/src/markets/data";
import { analyze, drivers } from "@/src/procurement/increase";

const sample = [
  "8.50",
  "100000",
  "12",
  "3.5",
  "50",
  "20",
  "10",
  "0",
  "6",
  "4",
  "4",
  "0",
];
const number = (s: string) => (s.trim() === "" ? NaN : Number(s));
const usd = (v: number, d = 0) =>
  v.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const pct = (v: number) => Number(v.toFixed(2)) + "%";
export default function Analyzer({
  series,
  date,
  offline = false,
  brief,
  publishAction,
}: {
  series: Series[];
  date: string;
  offline?: boolean;
  publishAction?: (form: FormData) => Promise<void>;
  brief?: import("@/src/price/model").Fields;
}) {
  const [values, set] = useState(
    brief
      ? [
          brief.price,
          brief.units,
          brief.increase,
          "0",
          ...Array<string>(8).fill(""),
        ]
      : sample,
  );
  const [name, title] = useState(
    brief?.part ?? "Powder-coated furniture brackets",
  );
  const [notes, write] = useState(
    brief?.reason ??
      "Illustrative supplier request. All cost shares and changes are hypothetical. Verify against the last agreed price before negotiating.",
  );
  const [id, select] = useState("");
  const [months, period] = useState(6);
  const [letter, paste] = useState("");
  const [example, mark] = useState(!brief);
  const i = indicators.find((x) => x.id === id),
    s = series.find((x) => x.id === id);
  const warning = s
    ? flag({ ...s, fallback: offline ? false : s.fallback }, new Date(date))
    : "";
  const indexed = s ? change(s, months) : null;
  const nums = values.map(number);
  const [price, units, request, opening] = nums;
  const weights = nums.slice(4, 8),
    changes = nums.slice(8);
  if (indexed !== null) changes[0] = indexed;
  const r = analyze(price, units, request, weights, changes, opening);
  function input(k: number, label: string) {
    return (
      <label>
        {label}
        <input
          type="number"
          step="any"
          value={k === 8 && indexed !== null ? indexed.toFixed(4) : values[k]}
          disabled={k === 8 && !!s}
          onChange={(e) => {
            mark(false);
            set(values.map((v, j) => (j === k ? e.target.value : v)));
          }}
        />
      </label>
    );
  }
  return (
    <div className="increase" data-clarity-mask="true">
      <div className="edit">
        <small>KK PROCUREMENT SOLUTIONS · PRIVATE PREVIEW</small>
        <h1>Supplier Price Increase Analyzer</h1>
        <p>
          Proposed service · $149 per review. Model one item at unchanged annual
          volume. Your inputs stay in this tab.
        </p>
        <div className="line">
          <button
            onClick={() => {
              mark(false);
              set(sample.map(() => "0"));
              select("");
              title("");
              paste("");
              write("");
            }}
          >
            Clear sample
          </button>
          <button onClick={() => location.reload()}>Reset example</button>
        </div>
        <label>
          Part or category
          <input
            value={name}
            onChange={(e) => {
              mark(false);
              title(e.target.value);
            }}
          />
        </label>
        <label>
          Supplier notice · optional working notes, excluded from report
          <textarea
            value={letter}
            onChange={(e) => paste(e.target.value)}
            placeholder="Paste the request here for reference. Enter figures manually below."
          />
        </label>
        <div className="pair">
          {[
            "Current unit price ($)",
            "Annual units",
            "Increase requested (%)",
            "Opening offer (%)",
          ].map((x, k) => (
            <div key={x}>{input(k, x)}</div>
          ))}
        </div>
        <h2>What changed?</h2>
        <p>
          Enter each share of the original unit price and the change in that
          component over the same period. Use negative numbers for declines.
          Leave unchanged items at zero.
        </p>
        <label>
          Material evidence
          <select
            value={id}
            onChange={(e) => {
              select(e.target.value);
              mark(false);
            }}
          >
            <option value="">Manual estimate</option>
            {indicators.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        {s && (
          <label>
            Baseline month
            <select
              value={months}
              onChange={(e) => period(Number(e.target.value))}
            >
              {s.points.slice(0, 12).map((p, k) => (
                <option key={p.month} value={12 - k}>
                  {p.month}
                </option>
              ))}
            </select>
          </label>
        )}
        {drivers.map((x, k) => (
          <div key={x} className="pair">
            {input(k + 4, x + " share %")}
            {input(k + 8, x + " change %")}
          </div>
        ))}
        <label>
          Evidence and assumptions · included in report
          <textarea
            value={notes}
            onChange={(e) => {
              mark(false);
              write(e.target.value);
            }}
          />
        </label>
        {r && name.trim() && (
          <button disabled={!!warning} onClick={() => window.print()}>
            Print / save report as PDF
          </button>
        )}
        {publishAction && brief && r && !warning && (
          <form action={publishAction}>
            <input
              type="hidden"
              name="report"
              value={JSON.stringify({ weights, changes, opening, notes })}
            />
            <label>
              <input type="checkbox" name="review" required /> I reviewed the
              figures and customer-facing notes. Publish this version privately.
            </label>
            <button
              disabled={
                !!s ||
                !notes.trim() ||
                notes.length > 1000 ||
                name !== brief.part ||
                price !== +brief.price ||
                units !== +brief.units ||
                request !== +brief.increase
              }
            >
              Publish private PDF
            </button>
            <small>
              Keep the original brief and enter manual changes with evidence (up
              to 1,000 characters). Working notes are excluded.
            </small>
          </form>
        )}
      </div>
      {!r || !name.trim() ? (
        <aside role="alert">
          Enter a part name, positive price, volume, and increase. Complete each
          field. Shares must total at most 100%. Keep the offer between zero and
          the request.
        </aside>
      ) : (
        <article>
          <small>
            KK PROCUREMENT SOLUTIONS &nbsp; / &nbsp;{" "}
            {example ? "ILLUSTRATIVE EXAMPLE" : "DRAFT · REVIEW REQUIRED"}
          </small>
          <h2>Supplier price increase review</h2>
          <p>
            {name} · {date}
          </p>
          {warning && <p role="alert">{warning}. Hold for source review.</p>}
          <div className="headline">
            <div>
              <b>{pct(request)}</b>Requested
            </div>
            <div>
              <b>{pct(r.modeled)}</b>Modeled
            </div>
            <div>
              <b>{usd(Math.abs(r.difference))}</b>
              {r.gap >= 0 ? "Above model / year" : "Below model / year"}
            </div>
          </div>
          <p>
            At {units.toLocaleString("en-US")} units, the proposed price rises
            from {usd(price, 4)} to {usd(r.proposed, 4)}. Annual spend would
            rise from {usd(r.annual)} to {usd(r.annual + r.added)}.
          </p>
          <h3>Cost breakdown</h3>
          <table>
            <thead>
              <tr>
                {["Component", "Share", "Change", "Annual impact"].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...drivers, "Unchanged"].map((x, k) => (
                <tr key={x}>
                  <td>{x}</td>
                  <td>{pct(weights[k] ?? r.unchanged)}</td>
                  <td>{pct(changes[k] ?? 0)}</td>
                  <td>{usd(((r.contributions[k] ?? 0) * r.annual) / 100)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                <th>100%</th>
                <th>{pct(r.modeled)}</th>
                <th>{usd((r.annual * r.modeled) / 100)}</th>
              </tr>
            </tfoot>
          </table>
          <p>
            Each impact equals current annual spend × component share × change.
            Assumes full pass-through and no change in volume or mix. Figures
            are rounded.
          </p>
          {i && s && (
            <p>
              <a
                href={"https://data.bls.gov/timeseries/" + id}
                target="_blank"
                rel="noreferrer"
              >
                BLS PPI · {i.label} · {id}
              </a>{" "}
              · {s.points[12 - months].month} ({s.points[12 - months].value}) to{" "}
              {s.points[12].month} ({s.points[12].value}) · checked {s.checked}
              {offline ? " · fixed snapshot" : ""}. Indexes may be preliminary
              and revised. {i.note}
            </p>
          )}
          <p>
            {notes ||
              "Evidence still required. Treat all inputs as assumptions."}
          </p>
          <h3>Negotiation position</h3>
          <p>
            {r.gap > 0.001
              ? "Request support for the remaining " +
                Number(r.gap.toFixed(2)) +
                " percentage points before accepting the increase."
              : "The model does not show a material excess. Check timing, contract terms, and actual inputs before agreeing."}{" "}
            {i?.ask}
          </p>
          <p>
            At the selected offer of {pct(opening)} ({usd(r.offer, 4)} per
            unit), potential annual cost avoidance versus the request is{" "}
            <strong>{usd(r.avoidance)}</strong>. This is a negotiation scenario,
            not a forecast of realized savings.
          </p>
          <h3>Draft supplier reply · unsent</h3>
          <blockquote>
            Thank you for the {pct(request)} proposal for {name}. Please share
            the cost breakdown, reference periods, offsetting reductions, and
            proposed effective date.{" "}
            {opening === 0
              ? "We propose holding current pricing"
              : opening < request
                ? "Would you consider " + usd(r.offer, 4) + " per unit"
                : "We will review your proposed price"}{" "}
            pending verification. Can we agree on a review date and a mechanism
            for decreases as well?
          </blockquote>
        </article>
      )}
    </div>
  );
}
