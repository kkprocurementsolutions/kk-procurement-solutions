import { renderReportPdf } from "./report-pdf.ts";
import type { Brief } from "./savings";
import { createHash } from "node:crypto";
export const hashPdf = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
export async function assessmentCopy(
  brief: Brief,
  feedback: string,
  report: string,
  date: string,
  sample: boolean,
) {
  const structured = report.startsWith("KK8|");
  const content = structured ? report.slice(4) : report;
  const total = (brief.cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
  const pdf = await renderReportPdf(
    [
      "Approved scope",
      feedback.replace(/@@PAGE/g, "PAGE"),
      "",
      "Purchase records reviewed",
      brief.start +
        " through " +
        brief.end +
        " | " +
        total +
        " | " +
        brief.lines +
        " rows | " +
        brief.suppliers +
        " supplier codes",
      "",
      content,
    ].join("\n"),
    date,
    sample ? "Sandbox • Fictional assessment" : "Confidential • Customer copy",
    true,
    structured,
  );
  if (
    structured &&
    pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length !== 8
  )
    throw Error("Layout overflow");
  return pdf;
}
