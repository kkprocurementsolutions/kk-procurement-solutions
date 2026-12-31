import {
  indicators,
  flag,
  change,
  endpoint,
  type Series,
} from "@/src/markets/data";

type Guide = {
  indexes: string[];
  scope: string;
  drivers: [string, string][];
  ask: string;
  link: string;
};
const guides: Record<string, Guide> = {
  corrugated: {
    indexes: ["corrugated-packaging"],
    scope:
      "This index tracks finished shipping containers. It can help you question a box price adjustment, but it cannot isolate a change in linerboard costs.",
    drivers: [
      [
        "Board specification",
        "Hold inside dimensions, flute, and stacking strength constant. A lighter board can change both price and damage rates.",
      ],
      [
        "Print and tooling",
        "Separate recurring print charges from one-time plates and cutting dies. Check how many orders have already paid for the tooling.",
      ],
      [
        "Pallet utilization",
        "Compare boxes per pallet and delivered cost per thousand. A lower unit price can disappear on a partially filled truck.",
      ],
    ],
    ask: "Could you show the change per thousand boxes at our current specification and shipment size? Please identify any paper surcharge already included in the base price and the rule for reducing it when prices fall.",
    link: "landed-cost",
  },
  metal: {
    indexes: ["steel", "aluminum", "copper"],
    scope:
      "Follow the row for the material on your drawing. The copper series covers rod, bar, and shapes and has limited relevance to sheet stock. None of these indexes measures a finished assembly.",
    drivers: [
      [
        "Sheet yield",
        "Compare parts per sheet at the same grade and gauge. Ask how the fabricator credits reusable remnants and scrap.",
      ],
      [
        "Machine time",
        "Separate programming and batch setup from cutting, bends, and welding per part. Ask how a larger release changes the setup charge.",
      ],
      [
        "Finishing",
        "Specify masking, coating thickness, tolerances, and inspection. Include outside processing freight before comparing bids.",
      ],
    ],
    ask: "Can we agree on the metal weight and reference month for each part, then adjust only the metal portion in both directions? Please quote fabrication and finishing separately.",
    link: "should-cost-analysis",
  },
  additive: {
    indexes: ["plastic-resin"],
    scope:
      "Use this broad resin index only as background for polymer projects. Specialty powders and qualified filaments can move independently. For metal printing, request a quote for the specified powder grade.",
    drivers: [
      [
        "Build layout",
        "Ask how orientation, supports, and part spacing affect usable output per build. Keep required strength and finish fixed.",
      ],
      [
        "Machine time",
        "Compare a dedicated rush build with a shared build at the same process settings. A shorter delivery window can change the price materially.",
      ],
      [
        "Accepted yield",
        "Include support removal, curing, inspection, and reprints. Divide the total by the number of parts that pass inspection.",
      ],
    ],
    ask: "What would we pay per accepted part if we could share a build and extend delivery by one week? Please keep orientation, material traceability, and inspection requirements unchanged.",
    link: "supplier-qualification",
  },
  molding: {
    indexes: ["plastic-resin"],
    scope:
      "The resin index blends multiple materials. Check the specific polymer, grade, and buying period before applying a market adjustment. Only the resin share of a molded part is directly exposed.",
    drivers: [
      [
        "Resin consumption",
        "Use grams consumed per accepted part, including unrecovered runners and scrap. Check whether the specification permits regrind.",
      ],
      [
        "Press time",
        "Compare seconds per cycle, working cavities, and yield. A four-cavity tool running with one cavity blocked changes the economics.",
      ],
      [
        "Tool recovery",
        "Separate mold investment and maintenance from the piece price. Confirm when an amortized tooling charge expires.",
      ],
    ],
    ask: "Can we document resin weight per accepted part and agree on a quarterly adjustment for that grade? Please show conversion separately and confirm the price after we recover the tooling cost.",
    link: "total-cost-of-ownership",
  },
  flex: {
    indexes: ["plastic-resin"],
    scope:
      "The resin index is a starting point for polymer layers in a film or pouch. It does not track finished laminates, foil, ink, adhesives, or converting charges.",
    drivers: [
      [
        "Film construction",
        "Compare each layer, thickness, and barrier requirement. Use cost per usable length for rollstock and per accepted pouch for premade bags.",
      ],
      [
        "Artwork changes",
        "Separate plate fees and changeover waste by design. Ask which designs can run together on the same film structure.",
      ],
      [
        "Line performance",
        "Trial the film at the target speed and seal temperature. A lower roll price can cost more if seals fail or the line slows down.",
      ],
    ],
    ask: "If we combine compatible designs in one run, what happens to the minimum per design and the setup fee? Please separate the resin adjustment from printing and lamination.",
    link: "minimum-order-quantity",
  },
};
function pct(n: number) {
  return (n > 0 ? "+" : "") + n.toFixed(2) + "%";
}
export function Intelligence({
  category,
  series,
}: {
  category: string;
  series: Series[];
}) {
  const g = guides[category];
  if (!g) return null;
  return (
    <section className="kc-insights">
      <small>Market intelligence · U.S. producer prices</small>
      <h2>How does your quote compare?</h2>
      <p>{g.scope}</p>
      {g.indexes.map((slug) => {
        const i = indicators.find((x) => x.slug === slug)!;
        const row = series.find((x) => x.id === i.id);
        if (!row)
          return (
            <p key={slug}>
              {i.name} data unavailable. Confirm the benchmark before using it.
            </p>
          );
        const last = row.points[12],
          warning = flag(row);
        const month = new Date(last.month + "-01T00:00:00Z").toLocaleDateString(
          "en-US",
          { month: "long", year: "numeric", timeZone: "UTC" },
        );
        return (
          <div className="kc-benchmark" key={slug}>
            <div>
              <a href={"/market-intelligence/" + slug}>{i.label} →</a>
              <div>
                {month}
                {last.preliminary ? " · Preliminary" : ""}
              </div>
            </div>
            {warning ? (
              <strong className="kc-warning">
                {warning}. Verify with BLS before negotiating.
              </strong>
            ) : (
              <div className="kc-rates">
                {[1, 6, 12].map((n) => (
                  <div key={n}>
                    {n === 1 ? "1 month" : n + " months"}
                    <b>{pct(change(row, n))}</b>
                  </div>
                ))}
              </div>
            )}
            <div className="kc-source">
              <a href={endpoint(i.id)}>BLS · {i.id}</a> · Checked{" "}
              <time dateTime={row.fetchedAt ?? row.checked}>{row.checked}</time>
            </div>
          </div>
        );
      })}
      <p className="kc-caption">
        Changes from the same index 1, 6, and 12 months earlier. Figures are
        unadjusted for seasonality and subject to revision. Select an index for
        its history and cost calculator.
      </p>
      <h2>What drives your price?</h2>
      <div className="kc-drivers">
        {g.drivers.map(([name, text]) => (
          <div key={name}>
            <h3>{name}</h3>
            {text}
          </div>
        ))}
      </div>
      <div className="kc-ask">
        <small>Ask your supplier</small>
        <blockquote>{g.ask}</blockquote>
        <a href={"/glossary/" + g.link}>
          Review {g.link.replaceAll("-", " ")} →
        </a>
      </div>
      <p>
        Evaluating an existing contract?{" "}
        <a href="/procurement-savings-assessment">
          Explore the $299 Procurement Savings Assessment →
        </a>
      </p>
    </section>
  );
}
