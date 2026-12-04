export const fitWeights = {
  productAlignment: 25,
  geography: 10,
  manufacturing: 20,
  certifications: 10,
  commercialFit: 10,
  exportExperience: 5,
  informationCompleteness: 10,
  sourceReliability: 10,
} as const;

export type FitFactor = keyof typeof fitWeights;

export type ResearchSource = {
  id: string;
  url: string;
  researchedOn: string;
};

export type Assessment = {
  rating: number;
  rationale: string;
  sourceIds: readonly string[];
};

export function assessFit(
  sources: readonly ResearchSource[],
  assessments: Partial<Record<FitFactor, Assessment>>,
  asOf: string,
) {
  const sourceCounts = new Map<string, number>();
  for (const { id } of sources) {
    sourceCounts.set(id, (sourceCounts.get(id) ?? 0) + 1);
  }

  const issues: string[] = [];
  const validSourceIds = new Set<string>();
  for (const { id, url, researchedOn } of sources) {
    const parsed = URL.parse(url);
    const date = new Date(researchedOn);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(researchedOn) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === researchedOn &&
      researchedOn <= asOf;

    if (!id.trim() || sourceCounts.get(id) !== 1 ||
        parsed?.protocol !== "https:" || parsed.username || parsed.password ||
        !validDate) {
      issues.push("A research source has an invalid ID, URL or date.");
      continue;
    }
    validSourceIds.add(id);
  }

  let assessedWeight = 0;
  let weightedTotal = 0;
  const factors = (Object.keys(fitWeights) as FitFactor[]).map((factor) => {
    const weight = fitWeights[factor];
    const assessment = assessments[factor];
    if (!assessment) return { factor, weight, rating: null };

    const { rating, rationale, sourceIds } = assessment;
    if (!Number.isInteger(rating) || rating < 0 || rating > 100 ||
        !rationale.trim() || sourceIds.length === 0 ||
        sourceIds.some((id) => !validSourceIds.has(id))) {
      issues.push(`Invalid or unsupported assessment for ${factor}.`);
      return { factor, weight, rating: null };
    }

    assessedWeight += weight;
    weightedTotal += weight * rating;
    return { factor, weight, rating, rationale, sourceIds };
  });

  return {
    score: assessedWeight === 0 ? null : Math.round(weightedTotal / assessedWeight),
    evidenceCoverage: assessedWeight,
    factors,
    issues,
  };
}
