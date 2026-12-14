export const site = "https://kk-procurement-solutions.com";
export const googleSheetsHeading = "How to open in Google Sheets";
export const googleSheetsNote = "Download and unzip the Excel ZIP. Upload the .xlsx workbook to Google Drive, then right-click it and choose Open with → Google Sheets. These workbooks were designed for desktop Excel. Check formulas, charts, and formatting after opening them in Sheets.";
export const support = "sourcing@kk-procurement-solutions.com";
export const release = "1.0.0";
export const termsVersion = "2026-12-10";
export const bundle = "complete-procurement-toolkit";
export const sourceTag = "free-calculator";

export const catalog = [
  {
    slug: "rfq-supplier-comparison",
    name: "RFQ & Supplier Comparison Pro",
    title: "Supplier Comparison Spreadsheet & Excel RFQ Template",
    kicker: "Sourcing & supplier selection",
    price: 5900,
    description: "Compare up to 10 suppliers across multiple SKUs, normalize volume quotes to a landed basket, and document an evidence-based award recommendation.",
    audience: "Buyers, sourcing managers and procurement teams running competitive multi-item RFQs.",
    keywords: ["supplier comparison spreadsheet", "RFQ template Excel", "supplier quotation comparison Excel", "supplier selection matrix", "RFQ comparison template"],
    features: [
      ["Issue a consistent RFQ", "Capture specifications, required quantities and commercial instructions for up to 24 SKUs. Register up to 10 bidders with contacts, qualification status and payment days."],
      ["Normalize the commercial offers", "Capture 300 quote lines, including volume breaks. Select an applicable tier per SKU and supplier and compare freight, tariffs, tooling and other costs at common demand quantities."],
      ["Set your own award rules", "Weight landed cost and three configurable qualitative criteria. The executive scorecard checks bid coverage, exposes eligible supplier scores and flags a tie for review."],
    ],
    question: "Can I change the award criteria?",
    answer: "Yes. Rename the qualitative criteria and change the weights. The scorecard shows the weighted outcome and keeps qualification and SKU coverage visible.",
    link: "/services",
    linkText: "Explore strategic sourcing services",
  },
  {
    slug: "procurement-savings-tracker",
    name: "Procurement Savings Tracker Pro",
    title: "Procurement Cost Savings Tracker for Excel",
    kicker: "Savings & management reporting",
    price: 4900,
    description: "Track procurement projects from negotiation through implementation and report realized savings against target with a separate cost avoidance stream.",
    audience: "Procurement managers, finance partners and purchasing teams preparing monthly and annual management reports.",
    keywords: ["procurement cost savings tracker", "procurement savings template", "cost savings tracker Excel", "procurement KPI dashboard", "purchasing savings spreadsheet"],
    features: [
      ["Build a project pipeline", "Track up to 150 projects by owner, category, supplier, implementation date, status and probability."],
      ["Reconcile savings to verified volume", "Compare baseline and negotiated prices and log verified monthly purchase volumes. See annualized run rate, realized savings and cost avoidance in separate measures."],
      ["Report progress to leadership", "Review monthly savings versus target, annual KPI totals and supplier-level results. Exception flags identify incomplete or duplicate entries."],
    ],
    question: "How are realized savings and cost avoidance calculated?",
    answer: "Realized savings multiply an approved price reduction by verified post-implementation units. Avoidance uses documented proposed-price exposure and is reported separately from target attainment.",
    link: "/services",
    linkText: "Explore cost reduction services",
  },
  {
    slug: "advanced-landed-cost-calculator",
    name: "Advanced Landed Cost Calculator Pro",
    title: "Advanced Landed Cost Calculator Excel Workbook",
    kicker: "Import & sourcing economics",
    price: 3900,
    description: "Model order and per-unit landed costs across suppliers and SKUs with editable exchange rates, separate logistics charges and tariff sensitivity.",
    audience: "Importers, manufacturers and small businesses comparing domestic, nearshore and overseas sourcing.",
    keywords: ["landed cost calculator Excel", "landed cost spreadsheet", "import cost calculator Excel", "tariff calculator Excel", "total cost of ownership calculator"],
    features: [
      ["Normalize cross-border quotes", "Model up to 160 lines across eight sourcing scenarios. Convert factory prices and tooling using a user-entered exchange rate, then itemize freight, insurance, customs and other charges."],
      ["Calculate landed and annual costs", "See total order cost and landed cost per unit. Spread tooling over expected lifetime volume and project cost at annual demand."],
      ["Stress-test tariffs", "Enter the applicable tariff or duty rate and customs value, then compare annual costs at lower and higher duty assumptions."],
    ],
    question: "Where do tariffs and exchange rates come from?",
    answer: "You enter both. The workbook models your assumptions. Verify applicable rates, classifications, valuation and any special duties with a customs professional before making a sourcing decision.",
    link: "/tools/landed-cost-calculator",
    linkText: "Try the free landed cost calculator",
  },
  {
    slug: bundle,
    name: "Complete Procurement Toolkit",
    title: "Complete Procurement Toolkit | Three Advanced Excel Workbooks",
    kicker: "RFQ, savings and landed cost",
    price: 10900,
    description: "Get all three professional Excel tools for $109. Compare suppliers, model sourcing economics, and report verified savings in your own workbooks.",
    audience: "Procurement teams, manufacturers and owner-operators looking for practical tools across the sourcing lifecycle.",
    keywords: ["procurement toolkit Excel", "procurement Excel templates", "sourcing spreadsheet bundle"],
    features: [
      ["RFQ & Supplier Comparison Pro", "Compare normalized quotes and record a weighted award decision."],
      ["Procurement Savings Tracker Pro", "Track procurement projects and report verified savings against target."],
      ["Advanced Landed Cost Calculator Pro", "Model costs across sourcing scenarios and tariff assumptions."],
    ],
    question: "How much does the toolkit save?",
    answer: "The three individual tools total $147. The toolkit is $109, a $38 saving.",
    link: "/services",
    linkText: "Explore procurement services",
  },
] as const;

export const standaloneProducts = catalog.filter(product => product.slug !== bundle);

export function findStandaloneProduct(slug: unknown) {
  return standaloneProducts.find(product => product.slug === slug);
}

export function findProduct(slug: unknown) {
  return catalog.find(product => product.slug === slug);
}

export function productPrice(cents: number) {
  return `$${cents / 100}`;
}

export function productImage(slug: string) {
  return `/product-previews/${slug}.png`;
}
