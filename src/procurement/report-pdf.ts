import { regular, bold } from "./report-fonts.ts";
import PDFDocument from "pdfkit";

const colors = { ink: "#102C30", teal: "#006B5C", gray: "#43575B", pale: "#E9F4F0" };
const width = 516;
const sections = /^(executive (summary|recommendation)|approved (scope|requirements|sourcing brief)|sourcing (brief|requirements)|requirements|scope|research (coverage|boundary)|reviewed findings|illustrative findings|shortlist and evidence|(?:preliminary )?supplier (comparison|leads|shortlist)(?: and comparison)?|cost (?:analysis|recommendation)|commercial comparison|risks and evidence gaps|verification|rfq and (qualification(?: plan)?|commercial comparison)|next steps?|(?:final sourcing )?recommendation|decision (?:gate|boundary))$/i;

export async function renderReportPdf(report: string, deliveredAt: string, productName?: string, savings = false, structured = false) {
  const title = savings ? "Procurement Savings Assessment" : "Supplier Discovery Report";
  const label = savings ? "SAVINGS ASSESSMENT" : "SUPPLIER DISCOVERY";
  const pdf = new PDFDocument({
    font: "",
    size: "LETTER", margins: { top: 92, bottom: 62, left: 48, right: 48 },
    bufferPages: true, autoFirstPage: false,
    info: { CreationDate: new Date(deliveredAt), ModDate: new Date(deliveredAt), Title: productName ? `${title} | ${productName}` : title, Author: "KK Procurement Solutions" },
  });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.once("end", () => resolve(Buffer.concat(chunks)));
    pdf.once("error", reject);
  });
  pdf.registerFont("Report", regular).registerFont("ReportBold", bold);
  pdf.addPage();
  pdf.font("Report").fontSize(10.5).fillColor(colors.ink);

  const published = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/New_York" })
    .format(new Date(deliveredAt));
  pdf.font("ReportBold").fontSize(9).fillColor(colors.teal).text(`${label}  /  ${published.toUpperCase()}`, 48, 98);
  pdf.moveDown(0.7).fontSize(30).fillColor(colors.ink).text(title, { width });
  if (productName) pdf.moveDown(0.3).fontSize(17).fillColor(colors.teal).text(productName, { width });
  pdf.moveDown(0.7);
  pdf.moveTo(48, pdf.y).lineTo(564, pdf.y).lineWidth(2).strokeColor(colors.teal).stroke();
  pdf.y += 15;

  const lines = report.trim().split(/\r?\n/);
  if (lines[0]?.trim().toLowerCase() === "supplier discovery report") lines.shift();
  let previousBlank = true;
  for (const [lineIndex, raw] of lines.entries()) {
    const value = raw.trim();
    if (structured && /^@@PAGE [2-8] /.test(value)) {
      pdf.addPage();
      pdf.font("ReportBold").fontSize(21).fillColor(colors.teal).text(value.slice(9),48,98,{width});
      pdf.y += 15;
      previousBlank = true;
      continue;
    }
    if (!value) {
      if (!previousBlank) pdf.y += 8;
      previousBlank = true;
      continue;
    }
    const supplierHeading = previousBlank && /^(staff evidence note|discovery lead):/i.test(lines[lineIndex + 1] ?? "");
    if (supplierHeading) {
      if (pdf.y > 605) pdf.addPage();
      pdf.font("ReportBold").fontSize(11).fillColor(colors.ink).text(value, { width, paragraphGap: 3 });
      previousBlank = false;
      continue;
    }
    const heading = previousBlank && (sections.test(value) ||
      (savings && /^(purchase records reviewed|spend breakdown|savings opportunities|supplier consolidation|assumptions|confidence|90-day (action )?plan|hardware|packaging)$/i.test(value)));
    previousBlank = false;
    if (heading) {
      if (pdf.y > 685) pdf.addPage();
      pdf.y += 4;
      pdf.font("ReportBold").fontSize(14).fillColor(colors.teal).text(value, { width, paragraphGap: 4 });
      continue;
    }

    pdf.font("Report").fontSize(10.5).fillColor(colors.ink);
    // Render citations separately so wrapped URLs remain clickable in the PDF.
    const parts = value.split(/(https:\/\/[^\s<>"]+)/g);
    for (const [index, part] of parts.entries()) {
      const content = part.trim();
      if (!content) continue;
      const href = index % 2 ? content.replace(/[.,;!?]+$/, "") : "";
      const url = href ? URL.parse(href) : null;
      if (url?.protocol === "https:" && !url.username && !url.password) {
        pdf.fillColor(colors.teal).text(content, { width, link: url.href, underline: true, lineGap: 3 });
        pdf.fillColor(colors.ink);
      } else {
        pdf.text(content, { width, lineGap: 3 });
      }
    }
  }

  const { count } = pdf.bufferedPageRange();
  for (let index = 0; index < count; index++) {
    pdf.switchToPage(index);
    pdf.rect(0, 0, 612, 10).fill(colors.teal);
    pdf.rect(48, 34, 30, 26).fill(colors.teal);
    pdf.font("ReportBold").fontSize(12).fillColor("white").text("KK", 54, 39, { lineBreak: false });
    pdf.fontSize(10).fillColor(colors.ink).text("KK PROCUREMENT SOLUTIONS", 88, 42, { lineBreak: false });
    pdf.moveTo(48, 741).lineTo(564, 741).lineWidth(1).strokeColor(colors.pale).stroke();
    pdf.font("Report").fontSize(8).fillColor(colors.gray).text(label, 48, 750, { lineBreak: false });
    pdf.text(`${index + 1} / ${count}`, 529, 750, { lineBreak: false });
  }
  pdf.end();
  return finished;
}
