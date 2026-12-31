"use client";
import {Subscribe} from "./Subscribe";
import React, { useState } from "react";
import { indicators, change, flag, endpoint, type Series } from "./data";
const pct = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
const date = (s: string) =>
  new Date(s + "-01T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function Chart({ s, small = false }: { s: Series; small?: boolean }) {
  const y = s.points.map((x) => x.value),
    min = Math.min(...y),
    max = Math.max(...y);
  const h = small ? 42 : 160,
    w = small ? 118 : 600;
  const coords = y.map((v, i) => [
    (i * w) / 12,
    max === min ? h / 2 : 6 + ((h - 12) * (max - v)) / (max - min),
  ]);
  const line = coords.map((p) => p.join(",")).join(" ");
  return (
    <svg
      viewBox={`-5 0 ${w + 10} ${h}`}
      role="img"
      aria-label={`Index from ${y[0]} to ${y[12]} over 12 months`}
    >
      {!small &&
        [6, 80, 154].map((t) => (
          <path
            key={t}
            d={`M0 ${t}H600`}
            stroke="#cddce4"
            strokeDasharray="4 5"
          />
        ))}
      <polygon
        points={`0,${h} ${line} ${w},${h}`}
        fill="#09b7a3"
        opacity=".12"
      />
      <polyline
        points={line}
        fill="none"
        stroke="#007d78"
        strokeLinejoin="round"
        strokeWidth={small ? 2 : 3}
      />
      {!small &&
        coords.map(([x, v], i) => (
          <circle key={x} cx={x} cy={v} r={4} fill="#00635f">
            <title>
              {date(s.points[i].month)} · {y[i].toFixed(3)}
            </title>
          </circle>
        ))}
    </svg>
  );
}
export function Panel({
  series,
  slug,
  offline = false,
  asOf,
}: {
  series: Series[];
  slug?: string;
  offline?: boolean;
  asOf: string;
}) {
  const [spend, setSpend] = useState("100000"),
    [share, setShare] = useState("40"),
    [months, setMonths] = useState(6);
  const href = (v?: string) =>
    offline
      ? "#" + (v || "overview")
      : "/market-intelligence" + (v ? "/" + v : "");
  const site = offline ? "https://kk-procurement-solutions.com/" : "/";
  const i = indicators.find((x) => x.slug === slug);
  const s = series.find((x) => x.id === i?.id);
  const status = (r: Series) => flag(r, new Date(asOf));
  const result = s
    ? (((Number(spend) * Number(share)) / 100) * change(s, months)) / 100
    : 0;
  const valid =
    spend !== "" &&
    share !== "" &&
    Number(spend) >= 0 &&
    Number(share) >= 0 &&
    Number(share) <= 100 &&
    Number.isFinite(result);
  return (
    <div className="kmi">
      <div className="mast">
        <small>
          KK PROCUREMENT SOLUTIONS ·{" "}
          {offline ? "PRIVATE REVIEW" : "MARKET INTELLIGENCE"}
        </small>
        <h1>
          {i ? i.name + " price trends" : "Procurement market intelligence"}
        </h1>
        <p>
          {i
            ? i.label
            : "Track how U.S. producer prices are moving before you discuss a supplier’s next quote."}
        </p>
        <span>
          Monthly U.S. producer price indexes · Unadjusted · Index points, not
          dollars per unit
        </span>
      </div>
      <div className="tabs">
        <a href={href()} aria-current={!i ? "page" : undefined}>
          Overview
        </a>
        {indicators.map((x) => (
          <a
            key={x.id}
            href={href(x.slug)}
            aria-current={x === i ? "page" : undefined}
          >
            {x.name}
          </a>
        ))}
      </div>
      {!i || !s ? (
        <>
          <div className="grid">
            {indicators.map((x) => {
              const r = series.find((z) => z.id === x.id)!,
                last = r.points[12];
              return (
                <a className="box" key={x.id} href={href(x.slug)}>
                  <small>
                    {date(last.month)} {last.preliminary ? "· Preliminary" : ""}
                  </small>
                  <h2>{x.name} →</h2>
                  <p>{x.label}</p>
                  <b>{last.value.toFixed(3)}</b>
                  <Chart s={r} small />
                  <div className="pair">
                    <span>
                      1 month <strong>{pct(change(r, 1))}</strong>
                    </span>
                    <span>
                      12 months <strong>{pct(change(r, 12))}</strong>
                    </span>
                  </div>
                  {status(r) && <em>{status(r)}</em>}
                </a>
              );
            })}
            <div className="box navy">
              <h2>How to read these numbers</h2>
              <p>
                Compare percentage changes. Each chart has its own scale, and
                index levels depend on the base period.
              </p>
              <p>
                Open a material to check the series, inspect monthly values, and
                model the impact on your spend.
              </p>
              <a href={site + "glossary/should-cost-analysis"}>
                Understand should-cost analysis →
              </a>
            </div>
          </div>
        </>
      ) : (
        <>
          {status(s) && (
            <em>{status(s)}. Check the source before using this figure.</em>
          )}
          <div className="split">
            <article className="box">
              <small>
                {date(s.points[12].month)}{" "}
                {s.points[12].preliminary ? "· Preliminary" : ""}
              </small>
              <h2>Index {s.points[12].value.toFixed(3)}</h2>
              <div className="metrics">
                {[1, 3, 6, 12].map((n) => (
                  <div key={n}>
                    {n} mo<strong>{pct(change(s, n))}</strong>
                  </div>
                ))}
              </div>
              <p>13 monthly readings · {i.base} = 100</p>
              <div className="plot">
                <div>
                  {[
                    Math.max(...s.points.map((x) => x.value)),
                    Math.min(...s.points.map((x) => x.value)),
                  ].map((v, n) => (
                    <span key={n}>{v.toFixed(1)}</span>
                  ))}
                </div>
                <Chart s={s} />
              </div>
              <div className="pair">
                {[0, 6, 12].map((n) => (
                  <span key={n}>{date(s.points[n].month)}</span>
                ))}
              </div>
              <details>
                <summary>Monthly values and release status</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Index</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.points.map((x) => (
                      <tr key={x.month}>
                        <td>{date(x.month)}</td>
                        <td>{x.value.toFixed(3)}</td>
                        <td>{x.preliminary ? "Preliminary" : "Published"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
              <p>
                <a href={endpoint(i.id)}>BLS data · {i.id} →</a> · Checked{" "}
                <time dateTime={s.fetchedAt ?? s.checked}>{s.checked}</time>
              </p>
            </article>
            <article className="box navy">
              <small>Buying implications</small>
              <h2>
                {change(s, months) > 0
                  ? "Check the basis of any increase"
                  : "Check whether a reduction is due"}
              </h2>
              <p>
                From {date(s.points[12 - months].month)} to{" "}
                {date(s.points[12].month)}, the index moved{" "}
                {pct(change(s, months))}. {i.note}
              </p>
              <small>Ask your supplier</small>
              <p>{i.ask}</p>
              <a href={site + i.link}>{i.guide} →</a>
            </article>
          </div>
          <article className="box model">
            <h2>What could this mean for your spend?</h2>
            <p>
              Illustrative annual impact if the full index change passes through
              to the exposed share at constant volume.
            </p>
            <div className="fields">
              <label>
                Annual spend ($)
                <input
                  type="number"
                  min="0"
                  value={spend}
                  onChange={(e) => setSpend(e.target.value)}
                />
              </label>
              <label>
                Exposed share (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={share}
                  onChange={(e) => setShare(e.target.value)}
                />
              </label>
              <label>
                Lookback
                <select
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                >
                  {[1, 3, 6, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "month" : "months"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <output aria-live="polite">
              {!valid
                ? "Enter nonnegative spend and a share from 0 to 100."
                : status(s)
                  ? "Estimate paused pending data verification."
                  : result.toLocaleString("en-US", {
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                    }) + " estimated annual cost change"}
            </output>
            <p>
              Spend × exposed share × {pct(change(s, months))} (full precision).
              A negative number indicates lower modeled cost. Actual contract
              resets, timing, and supplier terms may differ. Savings are not
              guaranteed.
            </p>
          </article>
        </>
      )}
      {!offline && process.env.NEXT_PUBLIC_KK_MARKET_ALERTS==="true" && <Subscribe slug={slug} />}
      <div className="box tail">
        <h2>Are your supplier prices moving with the market?</h2>
        <p>
          Identify which purchases deserve a closer look and where to focus your
          next negotiation.
        </p>
        <a href={site + "procurement-savings-assessment"}>
          Explore the $299 Procurement Savings Assessment →
        </a>
        <p>
          <a href={site + "contact"}>Discuss a custom sourcing project</a>
        </p>
      </div>
      <p className="fine">
        Source ·{" "}
        <a href="https://www.bls.gov/ppi/">
          U.S. Bureau of Labor Statistics, Producer Price Index
        </a>
        . KK calculates changes as (latest index ÷ earlier index − 1) × 100. BLS
        can revise readings for four months. These benchmarks do not establish a
        supplier’s costs or predict future prices.{" "}
        {offline
          ? "This review file is a fixed snapshot as of " +
            asOf +
            ". External links open live sites."
          : ""}
      </p>
    </div>
  );
}
