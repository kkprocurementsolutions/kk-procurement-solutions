import { assessFit, type Assessment, type FitFactor, type ResearchSource } from "./evidence.ts";

export type SourcingRequest = {
  preferences?: import("./preferences.ts").Preferences;
  productName: string;
  productDescription: string;
  annualVolume: string;
  deliveryLocation: string;
};

type ResearchPlan = Pick<SourcingRequest, "productName" | "productDescription">;

type CandidateEvidence = {
  name: string;
  sources: readonly ResearchSource[];
  assessments: Partial<Record<FitFactor, Assessment>>;
};

export type ResearchProvider = {
  mode: "simulated" | "live";
  discover(plan: ResearchPlan): Promise<readonly CandidateEvidence[]>;
};

const requiredFields = [
  "productName",
  "productDescription",
  "annualVolume",
  "deliveryLocation",
] as const;

export async function runResearch(
  request: SourcingRequest,
  provider: ResearchProvider,
  asOf: string,
) {
  const missingFields = requiredFields.filter((field) => !request[field].trim());
  if (missingFields.length) {
    return { status: "needs_clarification" as const, missingFields };
  }

  // The caller prepares a public-safe description before passing it to research.
  const plan = {
    productName: request.productName.trim(),
    productDescription: request.productDescription.trim(),
  };
  const discovered = await provider.discover(plan);
  const candidates = discovered.map(({ name, sources, assessments }) => {
    const fit = assessFit(sources, assessments, asOf);
    return { name, sources, fit };
  });

  return { status: "requires_review" as const, mode: provider.mode, candidates };
}
