export const savingsPrice = 29900;
export const header = "category,supplier,item,unit,quantity,unit_price_usd";
export const example = [
  header,
  "Hardware,A,H35,each,60000,2.40",
  "Hardware,B,H35,each,20000,2.10",
  "Packaging,C,C42,each,40000,2.80",
  "Packaging,D,C42,each,20000,2.50",
].join("\n");

// Simple CSV contract. Only coded fields, no embedded commas, quotes or formulas.
export function readPurchases(csv: string) {
  if (csv.length > 150000)
    throw Error("Keep the file under 150,000 characters.");
  const [first, ...lines] = csv.trim().split(/\r?\n/);
  if (first !== header || !lines.length || lines.length > 1000)
    throw Error("Use the template header and 1–1,000 purchase rows.");
  let cents = 0;
  const suppliers = new Set<string>();
  const categories = new Set<string>();
  const rows = lines.map((line, i) => {
    const fields = line.split(",").map((v) => v.trim());
    const [category, supplier, , , quantity, price] = fields;
    if (
      fields.length !== 6 ||
      fields
        .slice(0, 4)
        .some((v) => !/^[a-z0-9][a-z0-9 _./-]{0,39}$/i.test(v)) ||
      !/^[1-9]\d{0,6}$/.test(quantity) ||
      !/^\d{1,7}(\.\d{1,2})?$/.test(price) ||
      Number(price) <= 0
    )
      throw Error(
        "Check row " +
          (i + 2) +
          ". Use four short labels, a positive whole quantity and a positive USD price with up to two decimals.",
      );
    const cost = Number(quantity) * Math.round(Number(price) * 100);
    cents += cost;
    if (!Number.isSafeInteger(cents))
      throw Error(
        "Check quantities and prices. Total exceeds the supported range.",
      );
    suppliers.add(supplier.toLowerCase());
    categories.add(category.toLowerCase());
    return fields.join(",");
  });
  return {
    csv: [header, ...rows].join("\n"),
    cents,
    suppliers: suppliers.size,
    categories: categories.size,
    lines: rows.length,
  };
}
export function readBrief(form: FormData) {
  const field = (k: string) => String(form.get(k) ?? "").trim();
  const start = field("start"),
    end = field("end"),
    goal = field("goal"),
    constraints = field("constraints");
  const month = (v: string) =>
    /^20\d\d-(0[1-9]|1[012])$/.test(v)
      ? Number(v.slice(0, 4)) * 12 + Number(v.slice(-2))
      : NaN;
  const months = month(end) - month(start) + 1;
  if (!(months >= 6 && months <= 12))
    throw Error(
      "Choose 6–12 consecutive months, including the first and last month.",
    );
  if (
    goal.length < 10 ||
    goal.length > 600 ||
    constraints.length > 600 ||
    (goal + constraints).includes("\0")
  )
    throw Error(
      "Describe your priorities in 10–600 characters. Limit constraints to 600 characters.",
    );
  return { start, end, goal, constraints, ...readPurchases(field("csv")) };
}
export type Brief = ReturnType<typeof readBrief>;
export const stages = {
  draft: "Draft",
  submitted: "Awaiting scope review",
  clarify: "More information requested",
  approved: "Scope approved",
};
export type Stage = keyof typeof stages;
