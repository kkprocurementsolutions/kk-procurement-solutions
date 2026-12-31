import React from "react";
import terms from "@/src/seo/glossary.json";

const offers: Record<string, [string, string, string]> = {
  source: [
    "Need suppliers that fit your order?",
    "Get a staff-reviewed shortlist with fit, risks, dated sources, and open questions.",
    "Explore the $199 Sourcing Report",
  ],
  assessment: [
    "Where could you reduce purchasing costs?",
    "Review your spending and prioritize opportunities worth investigating.",
    "Explore the $299 Savings Assessment",
  ],
  calculator: [
    "Compare delivered prices",
    "Enter your own freight, duties, and order quantities.",
    "Open the landed cost calculator",
  ],
  tracker: [
    "Track the financial impact",
    "Separate proposed savings from realized results.",
    "Explore Savings Tracker Pro",
  ],
  rfq: [
    "Comparing several suppliers?",
    "Organize requirements, quotes, and evaluation criteria in one workbook.",
    "Explore RFQ & Supplier Comparison Pro",
  ],
  project: [
    "Working through a purchase like this?",
    "Tell us what you buy and what you want to improve.",
    "Discuss a custom project",
  ],
};
export const destinations: Record<string, string> = {
  source: "/supplier-discovery",
  assessment: "/procurement-savings-assessment",
  calculator: "/tools/landed-cost-calculator",
  tracker: "/products/procurement-savings-tracker",
  rfq: "/products/rfq-supplier-comparison",
  project: "/contact",
};
export function Guide({
  slug,
  offline = false,
}: {
  slug?: string;
  offline?: boolean;
}) {
  const term = terms.find((t) => t.slug === slug);
  const link = (s?: string) =>
    offline ? "#" + (s || "index") : "/glossary" + (s ? "/" + s : "");
  const site = offline ? "https://kk-procurement-solutions.com" : "";
  const groups = Array.from(new Set(terms.map((t) => t.group)));
  if (!term)
    return (
      <div className="kkg">
        <header>
          <small>
            KK PROCUREMENT SOLUTIONS &nbsp; / &nbsp; BUYER REFERENCE
          </small>
          <h1>Procurement glossary</h1>
          <p>
            Choose a term to see how it affects a buying decision. Each entry
            includes a worked example and a practical check.
          </p>
        </header>
        <div className="cards">
          {groups.map((group, i) => (
            <article key={group}>
              <small>0{i + 1} / 05</small>
              <h2>{group}</h2>
              {terms
                .filter((t) => t.group === group)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t) => (
                  <a key={t.slug} href={link(t.slug)}>
                    {t.name} →
                  </a>
                ))}
            </article>
          ))}
        </div>
      </div>
    );
  const [question, detail, action] = offers[term.cta];
  return (
    <div className="kkg">
      <header>
        <a href={link()}>← Procurement glossary</a>
        <small>{term.group}</small>
        <h1>{term.name}</h1>
        <p>{term.definition}</p>
      </header>
      <div className="columns">
        <article>
          <h2>How it works</h2>
          <p>{term.example}</p>
          <aside>
            <small>Illustrative example</small>
            <p>{term.math}</p>
          </aside>
          <h2>What to watch for</h2>
          <p>{term.warning}</p>
          <a href={site + term.guide}>{term.label} →</a>
        </article>
        <div>
          <article className="offer">
            <h2>{question}</h2>
            <p>{detail}</p>
            <a href={site + destinations[term.cta]}>{action} →</a>
          </article>
          <article>
            <small>Related terms</small>
            {term.related.map((id) => (
              <a key={id} href={link(id)}>
                {terms.find((x) => x.slug === id)?.name} →
              </a>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}
