import { assessFit, type Assessment, type FitFactor } from "./evidence.ts";

export const sampleResearchDate = "2026-12-07";

export const sampleBrief = {
  product: "Die-cast aluminum electronics enclosure",
  volume: "100 units per year",
  delivery: "Chicago, Illinois",
  requirements: "Catalog enclosure with a supplier-published IP65 or higher option. Prefer a gasketed lid. Exact internal dimensions and cutouts are open.",
} as const;

type SampleCandidate = {
  name: string;
  series: string;
  sources: readonly { id: string; title: string; url: string; researchedOn: string }[];
  assessments: Partial<Record<FitFactor, Assessment>>;
  verify: string;
};

function source(id: string, title: string, url: string) {
  return { id, title, url, researchedOn: sampleResearchDate };
}

const shortlist: readonly SampleCandidate[] = [
  {
    name: "Hammond Manufacturing",
    series: "1590Z Series",
    sources: [
      source("hammond-catalog", "1590Z product catalog", "https://www.hammfg.com/electronics/small-case/diecast/1590z"),
      source("hammond-machining", "Electrical enclosure modification service", "https://www.hammfg.com/electrical/mods"),
    ],
    assessments: {
      productAlignment: { rating: 100, rationale: "The catalog describes a gasketed die-cast aluminum enclosure family with IP66 performance.", sourceIds: ["hammond-catalog"] },
      manufacturing: { rating: 100, rationale: "The product family is documented as die-cast, and Hammond describes enclosure modification services.", sourceIds: ["hammond-catalog", "hammond-machining"] },
    },
    verify: "Identify a SKU with enough internal clearance. Request the approved drawing, current listing scope and confirmation that any cutouts preserve the required rating.",
  },
  {
    name: "Polycase",
    series: "AN Series",
    sources: [source("polycase-an", "AN Series specifications and machining", "https://www.polycase.com/an-series")],
    assessments: {
      productAlignment: { rating: 100, rationale: "The AN family lists gasketed die-cast aluminum enclosures and publishes an IP67 rating. Mounting options vary by part.", sourceIds: ["polycase-an"] },
      manufacturing: { rating: 100, rationale: "Polycase documents CNC machining for this family and describes cutout work at its Ohio facility.", sourceIds: ["polycase-an"] },
    },
    verify: "Check the specific model’s drawing, gasket installation instructions and ingress documentation for the machined configuration.",
  },
  {
    name: "Bud Industries",
    series: "AN-2901 hinged enclosure",
    sources: [source("bud-2901", "AN-2901 product and dimensional information", "https://www.budind.com/product/nema-ip-rated-boxes/an-hinged-diecast-aluminum-enclosure/an-2901/")],
    assessments: {
      productAlignment: { rating: 100, rationale: "The AN-2901 product page describes die-cast aluminum and publishes an IP66 rating.", sourceIds: ["bud-2901"] },
      manufacturing: { rating: 75, rationale: "The casting and enclosure configuration are documented. Machining scope for the requested lot remains open.", sourceIds: ["bud-2901"] },
    },
    verify: "Check the lid seal, hinge clearance and internal component height. Ask about cutout services and the quoted lead time for 100 units.",
  },
  {
    name: "ROLEC",
    series: "aluCASE",
    sources: [source("rolec-alucase", "aluCASE product range and technical data", "https://rolec-usa.com/products/product-ranges/alucase")],
    assessments: {
      productAlignment: { rating: 100, rationale: "The catalog describes a sealed die-cast aluminum family with IP66 and IP67 options and publishes variant dimensions.", sourceIds: ["rolec-alucase"] },
      manufacturing: { rating: 100, rationale: "ROLEC documents the alloy, casting design and enclosure customization services.", sourceIds: ["rolec-alucase"] },
    },
    verify: "Confirm the selected seal and SKU, lead time to Chicago, and whether custom machining and the associated test documentation can be quoted together.",
  },
  {
    name: "TAKACHI",
    series: "AL Series",
    sources: [source("takachi-al", "AL Series specifications and order information", "https://www.takachi-enclosure.com/products/AL")],
    assessments: {
      productAlignment: { rating: 100, rationale: "TAKACHI documents a die-cast aluminum family with IP65 protection, meeting the sample’s published rating threshold.", sourceIds: ["takachi-al"] },
      manufacturing: { rating: 75, rationale: "The casting and dimensional drawings are documented. Cutout service for this family remains open.", sourceIds: ["takachi-al"] },
      commercialFit: { rating: 75, rationale: "The published one-piece minimum accommodates the sample lot size in principle. The product is built to order, and the price and delivered schedule remain open.", sourceIds: ["takachi-al"] },
    },
    verify: "Confirm the selected model’s seal design and lead time. Identify the ordering channel and obtain a delivered quote for Chicago.",
  },
];

export const sampleCandidates = shortlist.map((candidate) => ({
  ...candidate,
  fit: assessFit(candidate.sources, candidate.assessments, sampleResearchDate),
}));

export const sampleFactorLabels: Record<FitFactor, string> = {
  productAlignment: "Product alignment",
  geography: "Delivery geography",
  manufacturing: "Manufacturing evidence",
  certifications: "Certification evidence",
  commercialFit: "Commercial fit",
  exportExperience: "Export experience",
  informationCompleteness: "Information completeness",
  sourceReliability: "Source reliability",
};

export function sampleReportCsv() {
  const rows: (string | number)[][] = [
    ["Supplier", "Series", "Fit for assessed factors", "Evidence coverage (%)", "Evidence", "Unknown factors", "Verify next", "Sources", "Reviewed"],
    ...sampleCandidates.map(({ name, series, fit, verify, sources }) => [
      name,
      series,
      fit.score ?? "",
      fit.evidenceCoverage,
      fit.factors.flatMap((factor) => factor.rating === null ? [] : [factor.rationale]).join(" "),
      fit.factors.filter(({ rating }) => rating === null).map(({ factor }) => sampleFactorLabels[factor]).join(", "),
      verify,
      sources.map(({ url }) => url).join(" "),
      sampleResearchDate,
    ]),
  ];
  return rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n") + "\r\n";
}
