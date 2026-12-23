import {
  type Preferences,

  modes,
  mentions,
  matchSupplier,
  publishable,
} from "./preferences.ts";
import { createHash } from "node:crypto";
import type {rescore} from "./supplier-scorecard.ts";
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const safe = (s: string) =>
  !!s?.trim() &&
  !/[\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]|https?:|www\.|@|\$|\b(?:SIM-PO|SIM-CA|fictional|simulated|internal only|award(?:ed)?|guaranteed)\b/i.test(
    s,
  );

export type ReportInput = {
  basis: string;
  brief: Record<"product"|"specifications"|"materials"|"annualVolume"|"orderQuantities"|"delivery",string>;
  rows: (ReturnType<typeof rescore>[number] & {score:number;risk:string})[];
  preferences: Preferences;
};
export function copyFields(input: ReportInput, enhanced = false) {
  const fields: [string, string, number, number][] = [
    ["summary", "Executive recommendation", 70, 310],
    ["scope", "Basis for inclusion and limits", 50, 260],
    ["priority", "How to choose between candidates", 60, 270],
    ["difference", "Explain the scoring differences", 60, 290],
    ["spec", "Buyer decisions before sampling", 50, 270],
    ["test", "Product test and acceptance evidence", 50, 270],
    ["capacity", "Scale and delivery checks", 50, 270],
    ["quote", "Commercial comparison instructions", 50, 270],
    ["stop", "When to pause or switch", 45, 250],
  ];
  if (enhanced)
    fields.push(
      ["commercialDate", "Public terms checked (YYYY-MM-DD)", 10, 10],
      ["geography", "Country exposure and alternate strategy", 45, 210],
      ["rfqDetails", "Product-specific RFQ instructions for supplier", 60, 270],
    );
  for (const r of input.rows) {
    const key = r.id + ".";
    if (r.decision === "Shortlist") {
      fields.push(
        [key + "site", "Reported location", 3, 48],
        [key + "focus", "Main reason to investigate", 8, 58],
        [key + "facts", "Public evidence", 45, 215],
        [key + "gap", "Open requirement", 30, 165],
        [key + "ask", "Evidence to request", 35, 195],
      );
      if (enhanced)
        fields.push(
          [key + "email", "Public business email or Unlisted", 5, 70],
          [
            key + "phone",
            "Phone or messaging number with channel, or Unlisted",
            6,
            65,
          ],
          [key + "contactUrl", "Public inquiry page", 9, 220],
          [key + "productUrl", "Terms source", 9, 220],
          [key + "factoryUrl", "Capacity source", 9, 220],
          [key + "minimum", "Minimum order and basis", 5, 80],
          [key + "sample", "Sampling time and trigger", 8, 100],
          [key + "bulk", "Production time and trigger", 8, 110],
          [key + "output", "Published capacity and limitations", 20, 145],
          [
            key + "route",
            "Manufacturing site and country-specific checks",
            45,
            185,
          ],
          [
            key + "verification",
            "How sources were reviewed and limitations",
            10,
            100,
          ],
        );
    } else fields.push([key + "reason", "Reason to defer", 30, 162]);
  }
  if (input.preferences.mode === modes[2])
    fields.push([
      "benchmark",
      "Compare the named supplier against a shortlisted alternative by name",
      60,
      285,
    ]);
  return fields;
}
type Stamp = { by: string; at: string };
export type Report = Stamp & {
  basis: string;
  copy: Record<string, string>;
  digest: string;
  version: number;
  review?: Stamp & { digest: string; pdfSha256?: string };
};
export function compose(
  input: ReportInput,
  values: Record<string, string>,
  version: number,
  by: string,
  at: string,
): Report | null {
  const copy: Record<string, string> = {};
  if (!Number.isSafeInteger(version) || version < 1) return null;
  for (const [key, , min, max] of copyFields(
    input,
    values.commercialDate !== undefined,
  )) {
    const value = values[key]?.trim();
    if (!value || value.length < min || value.length > max) return null;
    if (key === "commercialDate") {
      const day = new Date(value);
      if (
        !Number.isFinite(+day) ||
        day.toISOString().slice(0, 10) !== value ||
        value > at.slice(0, 10)
      )
        return null;
    } else if (key.endsWith("Url")) {
      const row = input.rows.find((r) => key.startsWith(r.id + "."));
      const u = URL.parse(value);
      if (
        !row ||
        !u ||
        u.origin !== new URL(row.url).origin ||
        !/^https:\/\/[a-z0-9.-]+(?:\/[\w./-]*)?$/i.test(value)
      )
        return null;
    } else if (key.endsWith(".email")) {
      if (
        value !== "Unlisted" &&
        !/^[a-z0-9._+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(value)
      )
        return null;
    } else if (key.endsWith(".phone")) {
      if (
        value !== "Unlisted" &&
        !/^(?:(?:Phone|WhatsApp) )?\+[\d ()-]{7,22}(?: \/ WhatsApp \+[\d ()-]{7,22})?$/.test(
          value,
        )
      )
        return null;
    } else if (!safe(value) || !/\p{L}/u.test(value)) return null;
    copy[key] = value;
  }
  const profiles = input.rows.filter((r) => r.decision === "Shortlist");
  const pref = input.preferences;
  if (
    pref.mode === modes[1] &&
    Object.values(copy).some((value) => !publishable(pref, value))
  )
    return null;
  if (
    pref.mode === modes[2] &&
    (!mentions(pref, copy.benchmark) ||
      !profiles.some(
        (r) =>
          matchSupplier(pref.entries[0], r.name, r.url) === "clear" &&
          copy.benchmark.toLowerCase().includes(r.name.toLowerCase()),
      ))
  )
    return null;
  if (
    !copy.summary.toLowerCase().includes(profiles[0].name.toLowerCase()) ||
    new Set(profiles.map((r) => copy[r.id + ".facts"])).size !== profiles.length
  )
    return null;
  const digest = hash([input.basis, version, at, copy]);
  return { basis: input.basis, copy, digest, version, by, at };
}
export function currentReport(input: ReportInput, report?: Report) {
  if (!report || input.basis !== report.basis) return null;
  const checked = compose(
    input,
    report.copy,
    report.version,
    report.by,
    report.at,
  );
  return checked && checked.digest === report.digest
    ? {
        ...checked,
        review:
          report.review?.digest === checked.digest ? report.review : undefined,
      }
    : null;
}
