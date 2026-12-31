import { indicators, flag, change, type Series } from "../markets/data.ts";
export const channels = [
  "Direct",
  "Search",
  "Social",
  "Referral",
  "Email",
  "Paid",
  "Unknown",
];
export const clicks = [
  "Health started",
  "Health completed",
  "Sourcing CTA",
  "Savings CTA",
  "Sourcing sample click",
  "Savings sample click",
  "Sourcing intake click",
  "Savings intake click",
];
export const paid = { "Sourcing paid": 199, "Savings paid": 299 };
export function source(ref: string, medium: string, origin: string) {
  if (/^(email|newsletter)$/i.test(medium)) return "Email";
  if (/^(cpc|paid|ppc|paid_social)$/i.test(medium)) return "Paid";
  if (!ref) return "Direct";
  try {
    const u = new URL(ref);
    if (u.origin === origin) return "Unknown";
    if (/(^|\.)(google|bing|duckduckgo|yahoo)\.[a-z.]+$/.test(u.hostname))
      return "Search";
    if (
      /(^|\.)(linkedin|facebook|instagram|youtube|x|t|reddit)\.(com|co)$/.test(
        u.hostname,
      )
    )
      return "Social";
    return "Referral";
  } catch {
    return "Unknown";
  }
}
export function validTopics(t: unknown): t is string[] {
  return (
    Array.isArray(t) &&
    t.length > 0 &&
    t.length <= indicators.length &&
    new Set(t).size === t.length &&
    t.every((s) => indicators.some((i) => i.slug === s))
  );
}
export const site = "https://kk-procurement-solutions.com";
export function issues(series: Series[], topics: string[], now: Date) {
  const sections = [];
  for (const i of indicators) {
    const s = series.find((v) => v.id === i.id);
    if (!topics.includes(i.slug) || !s?.fetchedAt || flag(s, now)) continue;
    const age = now.getTime() - Date.parse(s.fetchedAt);
    if (!Number.isFinite(age) || age < 0 || age > 48 * 3600000) continue;
    const point = s.points[12],
      delta = change(s, 1);
    if (
      !Number.isFinite(delta) ||
      Math.abs(delta) >= 10 - 1e-9 ||
      point.month > now.toISOString().slice(0, 7)
    )
      continue;
    const big = Math.abs(delta) >= 5 - 1e-9;
    sections.push({
      key: i.slug + "/" + point.month,
      slug: i.slug,
      big,
      text: [
        i.name +
          " · " +
          point.month +
          (point.preliminary ? " (preliminary)" : ""),
        i.label +
          " PPI " +
          point.value +
          " · " +
          (delta > 0 ? "+" : "") +
          delta.toFixed(2) +
          "% month over month",
        delta === 0
          ? "Review freight and processing separately if a supplier requests an increase."
          : delta < 0
            ? "Compare the material share of your last quote with today's index before requesting a reduction."
            : "Check the material share before accepting any increase to the entire unit price.",
        i.ask,
        site + "/market-intelligence/" + i.slug + "?utm_medium=email",
        "BLS series " + i.id + " · https://data.bls.gov/timeseries/" + i.id,
      ].join("\n"),
    });
  }
  return sections;
}
export function digest(
  parts: ReturnType<typeof issues>,
  stop: string,
  address: string,
) {
  return {
    subject: parts.some((p) => p.big)
      ? "KK market alert · Monthly move of 5% or more"
      : "KK monthly procurement update",
    text: [
      ...parts.map((p) => p.text),
      "Source · U.S. Bureau of Labor Statistics. Indexes may be revised. They do not measure individual supplier costs. Only fresh, eligible readings are included.",
      "Review your costs with a Procurement Savings Assessment\n" +
        site +
        "/procurement-savings-assessment?utm_medium=email",
      "Change your selections by requesting a new confirmation at " +
        site +
        "/market-intelligence",
      "Unsubscribe\n" + stop,
      "KK Procurement Solutions · " + address,
    ].join("\n\n"),
  };
}
