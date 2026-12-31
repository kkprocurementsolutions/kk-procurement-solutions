export const indicators = [
  {
    slug: "steel",
    name: "Steel",
    id: "WPU1017",
    label: "Steel mill products",
    base: "1982",
    note: "A broad mill index can move differently from a particular coil grade. Separate the steel in a fabricated part from bending, coating, and freight.",
    ask: "Which grade, reference month, and material weight support the surcharge? How do you credit offcuts?",
    link: "suppliers/sheet-metal-fabrication",
    guide: "Source sheet metal parts",
  },
  {
    slug: "aluminum",
    name: "Aluminum",
    id: "WPU102501",
    label: "Aluminum mill shapes",
    base: "1982",
    note: "This series covers processed aluminum shapes. A contract tied to primary metal and a regional premium can reset on a different schedule.",
    ask: "Can you split the base metal, regional premium, extrusion charge, and finishing on the same weight basis?",
    link: "glossary/should-cost-analysis",
    guide: "Build a should-cost estimate",
  },
  {
    slug: "copper",
    name: "Copper",
    id: "WPU10250238",
    label: "Copper and copper alloy rod, bar and shapes",
    base: "Dec 2003",
    note: "Use this for rod and bar purchases or machined components. Cable insulation, drawing costs, and exchange-traded cathode prices can follow different trends.",
    ask: "Which alloy and net weight did you use, and how does the return value of machining scrap affect the price?",
    link: "glossary/supplier-benchmarking",
    guide: "Benchmark a supplier quote",
  },
  {
    slug: "plastic-resin",
    name: "Plastic resin",
    id: "WPU066",
    label: "Plastic resins and materials",
    base: "1982",
    note: "This broad mix can mask moves in a specific polymer. A molded part also includes machine time, additives, labor, and rejected material.",
    ask: "What grade and resin weight per accepted part are in the quote? Does the reset account for regrind and inventory purchased earlier?",
    link: "suppliers/plastic-injection-molding",
    guide: "Source molded parts",
  },
  {
    slug: "corrugated-packaging",
    name: "Corrugated packaging",
    id: "WPU09150301",
    label: "Corrugated shipping containers",
    base: "Jun 1987",
    note: "This measures finished containers. Using it alongside a separate paper surcharge can count the same change twice. Match dimensions, flute, strength, and print coverage.",
    ask: "What changed in the delivered box price after controlling for board grade, order size, and freight per pallet?",
    link: "suppliers/corrugated-boxes",
    guide: "Compare box suppliers",
  },
];
export type Point = { month: string; value: number; preliminary: boolean };
export type Series = {
  id: string;
  points: Point[];
  checked: string;
  fetchedAt?: string;
  fallback: boolean;
};
export const endpoint = (id: string) =>
  "https://api.bls.gov/publicAPI/v2/timeseries/data/" + id;
export function monthIndex(month: string) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
}
export function parse(id: string, raw: unknown, now = new Date()): Series {
  const json = raw as {
    status: string;
    Results: {
      series: {
        seriesID: string;
        data: {
          year: string;
          period: string;
          value: string;
          footnotes?: { code?: string }[];
        }[];
      }[];
    };
  };
  const s = json.Results.series[0];
  if (json.status !== "REQUEST_SUCCEEDED" || s.seriesID !== id)
    throw Error("Unexpected BLS series");
  const checked = now.toISOString().slice(0, 10);
  const points = s.data
    .filter((x) => x.period !== "M13")
    .map((x) => {
      const month = x.year + "-" + x.period.slice(1);
      const value = Number(x.value);
      if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
        !/^M\d\d$/.test(x.period) ||
        !Number.isFinite(value) ||
        value <= 0 ||
        monthIndex(month) >= monthIndex(checked)
      )
        throw Error("Invalid monthly data");
      return {
        month,
        value,
        preliminary: !!x.footnotes?.some((f) => f.code === "P"),
      };
    })
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-13);
  if (
    points.length !== 13 ||
    points.some(
      (x, i) => monthIndex(x.month) !== monthIndex(points[0].month) + i,
    )
  )
    throw Error("Missing or repeated month");
  return { id, points, checked, fetchedAt: now.toISOString(), fallback: false };
}
export function change(s: Series, n: number) {
  return (s.points[12].value / s.points[12 - n].value - 1) * 100;
}
export function flag(s: Series, date = new Date()) {
  if (s.fallback) return "Saved data · refresh unavailable";
  if (monthIndex(date.toISOString()) - monthIndex(s.points[12].month) > 2)
    return "Delayed data · verify release";
  if (Math.abs(change(s, 1)) >= 10) return "Large move · verify source";
  return "";
}
export async function refresh(
  previous: Series,
  load: (url: string) => Promise<unknown>,
  now = new Date(),
) {
  try {
    const next = parse(previous.id, await load(endpoint(previous.id)), now);
    if (next.points[12].month < previous.points[12].month)
      throw Error("Release regressed");
    return next;
  } catch {
    return { ...previous, fallback: true };
  }
}
