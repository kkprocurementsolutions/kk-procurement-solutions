export const quoteFields = [
  ["unit", "Unit price (USD)"],
  ["setup", "Setup and tooling (USD)"],
  ["freight", "Estimated freight (USD)"],
  ["duty", "Estimated duties and tariffs (USD)"],
  ["other", "Other estimated landing charges (USD)"],
  ["moq", "Minimum units per SKU"],
  ["lead", "Production lead time (calendar days)"],
  ["terms", "Incoterm, named place, and payment terms"],
] as const;

export type QuoteInput = Record<(typeof quoteFields)[number][0], string>;
export type Quote = QuoteInput & { supplier: string; simulated: boolean };

function integer(value: string, min: number, max: number) {
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new Error("Check quantities, MOQ, and lead times.");
  return number;
}

function cents(value: string) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value)) throw new Error("Enter all USD amounts with up to two decimal places. Enter zero only when justified.");
  const [dollars, fraction = ""] = value.split(".");
  return Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
}

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (amount: number) => dollars.format(amount / 100);
const heading = "\n\nCost analysis\n";

export function compareQuotes(quantity: string, quotes: readonly Quote[]) {
  const units = integer(quantity, 1, 1_000_000);
  if (quotes.length !== 2 || new Set(quotes.map(({ supplier }) => supplier)).size !== 2 ||
      new Set(quotes.map(({ simulated }) => simulated)).size !== 1) {
    throw new Error("Choose two different suppliers with responses in the same delivery mode.");
  }

  const costs = quotes.map((quote) => {
    const moq = integer(quote.moq, 1, 1_000_000);
    const lead = integer(quote.lead, 1, 3650);
    if (moq > units) throw new Error("Both quotes must meet the requested quantity per SKU.");
    if (!quote.terms || quote.terms.length > 300 || /[\r\n\0]/.test(quote.terms)) {
      throw new Error("Enter the Incoterm, named place, and payment terms on one line for each quote.");
    }
    const unit = cents(quote.unit);
    if (unit === 0) throw new Error("Unit price must be greater than zero.");
    const setup = cents(quote.setup);
    const freight = cents(quote.freight);
    const duty = cents(quote.duty);
    const other = cents(quote.other);
    const merchandise = units * unit;
    const landed = merchandise + setup + freight + duty + other;
    if (!Number.isSafeInteger(landed)) throw new Error("The estimated total exceeds the supported range.");
    return { ...quote, moq, lead, unit, setup, freight, duty, other, merchandise, landed };
  }).sort((a, b) => a.landed - b.landed);

  const [first, second] = costs;
  return [
    first.simulated ? "Sandbox simulation. Both quotes and all commercial inputs are fictional. No supplier was contacted for this comparison." :
      "Based on recorded RFQ responses and staff-entered estimates.",
    `Basis: ${units.toLocaleString("en-US")} units per SKU. USD, one SKU per comparison. One-time charges are included in the first order.`,
    ...costs.map((row) => [
      row.supplier,
      `Unit price ${money(row.unit)} | Merchandise ${money(row.merchandise)} | Setup and tooling ${money(row.setup)}`,
      `Estimated freight ${money(row.freight)} | Estimated duties and tariffs ${money(row.duty)} | Other landing charges ${money(row.other)}`,
      `Estimated landed total ${money(row.landed)} | Estimated landed cost per unit ${money(row.landed / units)}`,
      `MOQ ${row.moq.toLocaleString("en-US")} per SKU | Production ${row.lead} calendar days, excluding transit | ${row.terms}`,
    ].join("\n")),
    ["Cost recommendation",
      first.landed === second.landed ? "The two options have the same estimated landed total. Compare lead time, quality, and terms before shortlisting." :
        `${first.supplier} has the lower estimated landed total by ${money(second.landed - first.landed)} per SKU. Prioritize it for sample and quote verification if the production schedule fits.`,
      "Confirm matching specifications and packaging, quote validity, factory and origin, freight scope, and broker-confirmed duties before committing. Check that staff-entered charges are additive under each Incoterm.",
    ].join("\n"),
  ].join("\n\n");
}

export function withCostAnalysis(report: string, comparison: string) {
  const base = report.split(heading)[0].trimEnd();
  const result = base + heading + comparison;
  if (!base || result.length > 60_000) throw new Error("The updated report exceeds the supported length.");
  return result;
}
