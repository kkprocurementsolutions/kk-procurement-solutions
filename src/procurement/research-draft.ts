import {screen,summary} from "./preferences.ts";
import { runResearch, type ResearchProvider, type SourcingRequest } from "./research.ts";
import { sampleCandidates, sampleFactorLabels } from "./sample-report.ts";

const catalogProvider: ResearchProvider = {
  mode: "simulated",
  async discover({ productName, productDescription }) {
    const brief = `${productName} ${productDescription}`;
    if (!/\bdie[- ]cast\b/i.test(brief) || !/\balumin(?:um|ium)\b/i.test(brief) || !/\benclosures?\b/i.test(brief)) {
      return [];
    }

    return sampleCandidates.map(({ name, series, sources, assessments }) => ({
      name: `${name} · ${series}`,
      sources,
      // Sample commercial and product-fit ratings were assessed against a different brief.
      assessments: { manufacturing: assessments.manufacturing },
    }));
  },
};

export async function createResearchDraft(request: SourcingRequest, approvedScope: string, asOf: string) {
  const result = await runResearch(request, catalogProvider, asOf);
  if (result.status === "needs_clarification") return null;

  const candidates = result.candidates.filter(r=>r.sources.every(s=>screen(request.preferences,r.name,s.url)==="clear")).map(({ name, sources, fit }, index) => [
    `${index + 1}. ${name}`,
    ...fit.factors.flatMap((factor) => factor.rating === null ? [] : [
      `${sampleFactorLabels[factor.factor]}: ${factor.rationale} [${factor.sourceIds.join(", ")}]`,
    ]),
    "Commercial status: Price, MOQ, capacity, availability and delivered lead time require a supplier quote.",
    `Open fit checks: ${fit.factors.filter(({ rating }) => rating === null).map(({ factor }) => sampleFactorLabels[factor]).join(", ")}.`,
    ...sources.map(({ id, url, researchedOn }) => `[${id}] ${url} (catalog reviewed ${researchedOn})`),
  ].join("\n"));
  const count = candidates.length;
  const outcome = count
    ? `The catalog surfaced ${count} preliminary leads. Review the cited manufacturing evidence and screen each lead against the approved requirements before recommending who should receive an RFQ.`
    : "No candidates were identified in the available catalog. Additional research is required before a shortlist can be recommended.";

  return [
    "Supplier Discovery Report",
    ...(request.preferences?.entries.length?[summary(request.preferences)]:[]),
    `Executive summary\n${outcome}`,
    "Approved scope\n" + approvedScope.trim(),
    `Sourcing brief\nProduct: ${request.productName.trim()}\nRequirement: ${request.productDescription.trim()}\nAnnual volume: ${request.annualVolume.trim()}\nDelivery: ${request.deliveryLocation.trim()}`,
    "Research coverage\nThis first pass uses a limited collection of manufacturer catalog pages. Record the sources and search terms used in any additional screening, and explain why promising leads were excluded.",
    "Supplier shortlist and comparison\n" + (count
      ? candidates.join("\n\n")
      : "No preliminary shortlist. Record each reviewed supplier, product or capability, evidence link, fit against must-have requirements and exclusion reason where applicable."),
    "Commercial comparison\nAsk shortlisted suppliers to quote the same specification and quantity. Compare unit price by volume tier, tooling or setup charges, MOQ, sample costs, landed delivery cost and lead time. Mark values as pending until quoted.",
    "Risks and evidence gaps\nConfirm the exact SKU or process, applicable certifications and quality documentation, capacity, and delivery coverage. Record which open items could disqualify a lead.",
    "RFQ and qualification plan\nShare the same approved brief with each selected supplier. Request specifications and drawings, a sample plan, price tiers, MOQ, production lead time and shipping terms. Verify the technical fit and compare landed cost before making a sourcing decision.",
  ].join("\n\n");
}
