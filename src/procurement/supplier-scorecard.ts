// Public excerpts can support a preliminary match. Only staff can record independent checks.
export const dimensions = [
  ["product", "Product and technical fit", 20],
  ["production", "Manufacturing", 15],
  ["quality", "Quality management", 15],
  ["capacity", "Production capacity", 10],
  ["identity", "Business legitimacy", 10],
  ["finance", "Financial stability", 10],
  ["compliance", "Compliance and certifications", 10],
  ["commercial", "Commercial competitiveness", 5],
  ["response", "Communication and responsiveness", 5],
] as const;
export const outcomes = [
  "Meets",
  "Manageable concern",
  "Major concern",
  "Blocker",
] as const;
type Area = (typeof dimensions)[number][0];
type Check = { outcome: (typeof outcomes)[number]; reference: string };
export type Checks = Partial<Record<Area, Check>>;
type Quotes = Record<
  | "build"
  | "material"
  | "process"
  | "site"
  | "quality"
  | "output"
  | "exception",
  string
>;
export function parseChecks(form: FormData, id: string) {
  const checks: Checks = {};
  for (const [area] of dimensions) {
    const key = id + ".check." + area;
    const outcome = form.get(key),
      ref = form.get(key + ".ref");
    if (!outcome && !ref) continue;
    const valid = outcomes.find((o) => o === outcome);
    if (
      !valid ||
      typeof ref !== "string" ||
      ref.length > 240 ||
      !/^\d{4}-\d{2}-\d{2} .{8,}$/.test(ref.trim())
    )
      return null;
    const day = ref.trim().slice(0, 10);
    const date = new Date(day);
    if (
      !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== day ||
      date.valueOf() > Date.now()
    )
      return null;
    checks[area] = { outcome: valid, reference: ref.trim() };
  }
  return checks;
}

export function scorecard(q: Quotes, checks: Checks = {}) {
  // Only the practice and output portions of quality and capacity can be claimed here.
  const support: Partial<Record<Area, number>> = {
    product: (q.build ? 10 : 0) + (q.material && !q.exception ? 10 : 0),
    production: (q.process ? 10 : 0) + (q.site ? 5 : 0),
    quality: q.quality ? 8 : 0,
    capacity: q.output ? 4 : 0,
  };
  const factors = dimensions.map(([area, label, weight]) => {
    const check = checks[area];
    const matched = support[area] ?? 0;
    const publicEvidence = matched > 0 || (area === "product" && !!q.exception);
    const points = check
      ? weight *
        {
          Meets: 1,
          "Manageable concern": 0.5,
          "Major concern": 0.25,
          Blocker: 0,
        }[check.outcome]
      : (weight + matched) / 2;
    return {
      area,
      label,
      weight,
      points,
      basis: check?.outcome ?? (publicEvidence ? "Public claim" : "Unknown"),
    };
  });
  const known = Object.values(checks).map((x) => x.outcome);
  const rating = known.includes("Blocker")
    ? "Critical"
    : known.includes("Major concern")
      ? "High"
      : known.length < dimensions.length
        ? "Unverified"
        : known.includes("Manageable concern") || q.exception
          ? "Moderate"
          : "Low";
  const hasEvidence = factors.some((f) => f.basis !== "Unknown");
  const evidenceStatus =
    known.length === dimensions.length
      ? "Independent checks complete"
      : known.length
        ? "Independent checks in progress"
        : hasEvidence
          ? "Public sources only"
          : "No evidence recorded";
  const suitability = hasEvidence
    ? Math.round(factors.reduce((s, f) => s + f.points, 0))
    : null;
  const decision =
    rating === "Critical" || rating === "High"
      ? "Hold"
      : q.exception
        ? "Conditional"
        : (q.build || checks.product?.outcome === "Meets") &&
            (q.process || checks.production?.outcome === "Meets") &&
            (suitability ?? 0) >= 60
          ? "Shortlist"
          : "Reserve";
  return { suitability, rating, evidenceStatus, decision, factors };
}

type Evidence = {
  id: string;
  name: string;
  date: string;
  url: string;
  evidence: string;
  quotes: Quotes;
  checks?: Checks;
};
export function rescore(rows: Evidence[]) {
  return rows
    .map(({ id, name, date, url, evidence, quotes, checks = {} }) => ({
      id,
      name,
      date,
      url,
      evidence,
      quotes,
      checks,
      ...scorecard(quotes, checks),
    }))
    .sort(
      (a, b) =>
        (b.suitability ?? -1) - (a.suitability ?? -1) ||
        a.id.localeCompare(b.id),
    );
}
