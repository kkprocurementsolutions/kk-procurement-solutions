import {regular} from "@/src/procurement/report-fonts";
import PDFDocument from "pdfkit";
import { calculate, type Report } from "./delivery";
import type { Fields } from "./model";
import { drivers } from "@/src/procurement/increase";
export async function pdf(b: Fields, r: Report, id: string, date: string) {
  const a = calculate(b, r);
  if (!a) throw Error("Invalid report");
  const money = (v: number) =>
    v.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const d = new PDFDocument({ font: "", size: "LETTER", margin: 48 });
  d.font(regular);
  const bytes: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    d.on("data", (c) => bytes.push(c));
    d.on("end", () => resolve(Buffer.concat(bytes)));
    d.on("error", reject);
  });
  const line = (s: string, size = 11, color = "#163850") => {
    d.fillColor(color).fontSize(size).text(s, { lineGap: 2 }).moveDown(0.5);
  };
  const label = (s: string) => line(s, 12, "#08766C");
  label("KK PROCUREMENT SOLUTIONS    /    SANDBOX    /    " + id.slice(0, 8));
  line("Supplier Price Increase Analyzer", 24);
  line(b.part, 16);
  line(
    "Published " +
      date.slice(0, 10) +
      "    |    Effective " +
      (b.date || "unconfirmed") +
      "    |    " +
      Number(b.units).toLocaleString("en-US") +
      " units annually",
  );
  label("Supplier request   +" + b.increase + "%");
  line(
    money(+b.price) +
      " to " +
      money(a.proposed) +
      " per unit. Annual spend rises from " +
      money(a.annual) +
      " to " +
      money(a.annual + a.added) +
      ".",
  );
  label("Cost model   " + a.modeled.toFixed(2) + "%");
  drivers.forEach((name, i) =>
    line(
      name +
        "    /    " +
        r.weights[i] +
        "% share    /    " +
        r.changes[i] +
        "% change    /    " +
        a.contributions[i].toFixed(2) +
        " percentage points",
    ),
  );
  line(
    "Unchanged residual share: " +
      a.unchanged.toFixed(2) +
      "%. Modeled annual change: " +
      money(a.added - a.difference) +
      ".",
  );
  label("Requested less modeled cost    " + money(a.difference) + " annually");
  line(
    "This difference is an estimate, not guaranteed savings. Ask for dated material invoices, wage changes and freight support before agreeing to a new baseline.",
  );
  line(
    "Opening position: " +
      r.opening +
      "% (" +
      money(a.offer) +
      " per unit). Confirm volume and the effective date in writing.",
  );
  label("Evidence and assumptions");
  line(r.notes);
  d.end();
  return done;
}
