import { runResearch, type SourcingRequest } from "./research.ts";

export type SupplierLead = {
  name: string;
  url: string;
  observation: string;
  origin: "staff" | "search";
  libraryReviewedOn?: string;
};

export const maxSupplierLeads = 12;

function sourceUrl(value: string) {
  const url = URL.parse(value);
  if (url?.protocol !== "https:" || url.username || url.password || value.length > 600) return null;
  url.hash = "";
  return url.href;
}

export function staffSupplierLeads(value: string): SupplierLead[] | null {
  const lines = value.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length > maxSupplierLeads) return null;

  const leads: SupplierLead[] = [];
  for (const line of lines) {
    const [name, address, ...observationParts] = line.split("|").map((part) => part.trim());
    const observation = observationParts.join(" | ");
    const url = sourceUrl(address ?? "");
    if (!name || name.length > 160 || !url || !observation || observation.length > 600) return null;
    leads.push({ name, url, observation, origin: "staff" });
  }
  return leads;
}

export async function runSourcingWorkflow(
  request: SourcingRequest,
  approvedScope: string,
  publicQuery: string,
  discover: () => Promise<readonly SupplierLead[]>,
  date: string,
  libraryQuery = "",
) {
  const leadsByUrl = new Map<string, SupplierLead>();
  const result = await runResearch(request, {
    mode: "live",
    async discover() {
      for (const lead of await discover()) {
        const url = sourceUrl(lead.url);
        if (!url || leadsByUrl.has(url)) continue;
        const name = lead.name.trim().slice(0, 160);
        if (!name) continue;
        leadsByUrl.set(url, { ...lead, url, name, observation: lead.observation.trim().slice(0, 600) });
        if (leadsByUrl.size === maxSupplierLeads) break;
      }

      return [...leadsByUrl.values()].map((lead, index) => ({
        name: lead.name,
        sources: [{ id: `S${index + 1}`, url: lead.url, researchedOn: lead.libraryReviewedOn ?? date }],
        assessments: {},
      }));
    },
  }, date);

  if (result.status === "needs_clarification") return result;

  const leads = result.candidates.map(({ sources }) => {
    const lead = leadsByUrl.get(sources[0].url)!;
    const checks = ["Verify legal entity and factory address", "Confirm origin and subcontracting", "Confirm must-have specifications, MOQ and available capacity"];
    if (lead.origin === "search") checks.unshift("Confirm this site belongs to the manufacturer and verify its claims at the source");
    return { ...lead, citation: sources[0].id, checks };
  });
  const workflow = {
    runId: crypto.randomUUID(),
    researchedOn: date,
    director: {
      approvedScope,
      requiredProduct: request.productName,
      specifications: request.productDescription,
      volume: request.annualVolume,
      delivery: request.deliveryLocation,
      publicQuery,
      libraryQuery,
      approach: [
        "Identify manufacturers and establish factory location.",
        "Screen evidence against the approved specifications, volume and delivery requirements.",
        "Recommend candidates for RFQ or document gaps for clarification or refund review.",
      ],
    },
    research: leads.map(({ name, url, observation, origin, citation, libraryReviewedOn }) => ({ name, url, observation, origin, citation, libraryReviewedOn })),
    risk: leads.map(({ citation, origin, checks }) => ({
      citation,
      status: origin === "staff" ? "qualification_pending" : "source_unverified",
      checks,
    })),
    quality: {
      status: leads.some(({ origin }) => origin === "staff") ? "awaiting_review" : leads.length ? "awaiting_evidence" : "no_leads",
      checks: ["Verify shortlist against the approved requirements", "Check each material claim against its cited page", "Mark unquoted costs, capacity and lead time as unknown"],
    },
  };

  const draft = [
    "Supplier Discovery Report",
    `Executive summary\n${leads.length
      ? `${leads.length} source-backed leads require qualification. Identify which should receive an RFQ after checking the requirements below.`
      : "This pass found no usable supplier leads. Complete the approved search before deciding whether to seek clarification or review a refund."}`,
    `Approved scope\n${approvedScope}`,
    `Sourcing requirements\nProduct: ${request.productName}\nSpecifications: ${request.productDescription}\nVolume: ${request.annualVolume}\nDelivery: ${request.deliveryLocation}`,
    `Preliminary supplier comparison\n${leads.map(({ name, citation, url, observation, origin, checks, libraryReviewedOn }) => [
      name,
      `${origin === "staff" ? "Staff evidence note" : "Discovery lead"}: ${observation}`,
      `[${citation}] ${url}${libraryReviewedOn ? ` (library source reviewed ${libraryReviewedOn})` : ""}`,
      `Qualification required: ${checks.join("; ")}.`,
    ].join("\n")).join("\n\n") || "No source-backed leads yet."}`,
    "RFQ and commercial comparison\nQuote the same specification and volume with each accepted supplier. Record MOQ, tooling, unit cost, capacity, lead time, Incoterms and landed cost. Keep unquoted values marked unknown.",
  ].join("\n\n");

  return { status: "requires_review" as const, workflow, draft };
}

export type SourcingWorkflowRecord = Omit<
  Extract<Awaited<ReturnType<typeof runSourcingWorkflow>>, { status: "requires_review" }>["workflow"],
  "quality"
> & {
  negotiation?: {
    simulated: boolean;
    drafts: { rfqId: string; supplier: string; subject: string; body: string; status: "unsent" }[];
    quality: { status: "approved"; approvedAt: string; checks: string[] };
  } | null;
  quality: {
    status: "awaiting_review" | "awaiting_evidence" | "no_leads" | "approved";
    checks: string[];
    reviewerId?: string;
    approvedAt?: string;
  };
};

export function reportHasReviewedCitation(report: string, citations: readonly { url: string }[]) {
  const urls = new Set(report.match(/https:\/\/[^\s<>"]+/g)?.map((url) => url.replace(/[.,;!?]+$/, "")));
  return citations.some(({ url }) => urls.has(url));
}
