import { mentions, modes, preferences } from "./preferences.ts";

const fields = [
  ["product", "product_name", "Product"],
  ["specifications", "product_description", "Specification"],
  ["materials", "materials", "Materials"],
  ["annualVolume", "annual_volume", "Annual volume"],
  ["orderQuantities", "order_quantities", "Order quantities"],
  ["delivery", "delivery_location", "Destination"],
] as const;

type Brief = Record<(typeof fields)[number][0], string>;
const normalize = (value: unknown) =>
  typeof value === "string" ? value.replace(/[\r\n\t ]+/g, " ").trim() : "";

// Never silently truncate a requirement or let report JSON override the buyer.
// A concise alternative must be a distinct line of the approved, buyer-visible scope.
export function reportBrief(details: Record<string, string>, scope = "") {
  const pref = preferences(details);
  const brief = {} as Brief;
  const issues: string[] = [];
  const lines = scope.split(/\r?\n/).map(line => line.trim());
  const usable = (value: string) => value.length > 0 && value.length <= 200 &&
    !/[\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069\ufffd]|https?:|www\.|@|\$|evaluation copy|internal only/i.test(value) &&
    !(pref?.mode === modes[1] && mentions(pref, value));
  if (!pref) return {error: "Review the supplier preferences before approval."};
  for (const [key, field, label] of fields) {
    const original = normalize(details[field]);
    const prefix = "Report " + label + " =";
    const matches = lines.filter(line => line.startsWith(prefix));
    const replacement = normalize(matches[0]?.slice(prefix.length));
    if (usable(original)) {
      if (matches.length && (matches.length !== 1 || replacement !== original))
        return {error: "Remove the conflicting scope line for " + label + ". The original field is already usable."};
      brief[key] = original;
    } else if (matches.length === 1 && usable(replacement)) {
      brief[key] = replacement;
    } else issues.push(prefix);
  }
  if (issues.length) return {error: "Confirm these fields with the customer. Add one line per field to the agreed scope using each prefix followed by up to 200 characters. Omit private names, prices, links and email addresses. " + issues.join(" / ")};
  if (pref.mode === modes[1] && mentions(pref,Object.values(brief).join(" ")))
    return {error: "The combined specifications mention an excluded supplier. Review the brief."};
  return {brief};
}
