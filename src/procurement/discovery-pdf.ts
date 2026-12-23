import { summary, modes } from "./preferences.ts";
import PDFDocument from "pdfkit";
import { regular, bold } from "./report-fonts.ts";

import {
  currentReport,
  type Report,
  type ReportInput,
} from "./report-copy.ts";

export function rfqText(b: ReportInput["brief"], details: string) {
  return [
    "Subject: Quote request | " + b.product + " | " + b.orderQuantities,
    "Hello [supplier name],",
    "Please quote " +
      b.specifications +
      " using " +
      b.materials +
      ". Our order size is " +
      b.orderQuantities +
      ", with a forecast of " +
      b.annualVolume +
      ". The forecast is for planning only. Please list any exceptions.",
    "Color and SKU split: [breakdown]    /    Required arrival: [date] in " +
      b.delivery +
      " [postal code]\nArtwork and packing: [attach revision and packing requirements]",
    "1. Product and sample\n" + details,
    "2. Price and terms\nQuote in USD per finished unit and per order. State minimums by design and variant, sample cost and credit, setup, packaging, testing, payment schedule and quote validity. Show the named shipping point and Incoterm. Separate freight, duties and delivery costs, identifying exclusions.",
    "3. Factory and timing\nIdentify the factory and subcontractors. Confirm available capacity for this release, sample and approval dates, production time, ship date and estimated arrival. State whether days are calendar or working days.",
    "4. Quality and follow-up\nInclude a specification sheet, test evidence and inspection plan. Describe sample approval, independent inspection access and remedies for defects or delays.",
    "Please respond by [date and time zone]. This inquiry carries no purchase commitment.",
    "Thank you,\n[Name, company and contact details]",
  ].join("\n\n");
}
export async function discoveryPdf(input: ReportInput, draft: Report) {
  const report = currentReport(input, draft);
  if (!report) throw Error("Report changed. Rebuild the preview.");
  const { brief: b, rows } = input,
    c = report.copy;
  const leads = rows.filter((r) => r.decision === "Shortlist"),
    others = rows.filter((r) => r.decision !== "Shortlist");
  const doc = new PDFDocument({
    font: "",
    size: "LETTER",
    margin: 0,
    autoFirstPage: false,
    bufferPages: true,
    info: {
      Title: "Supplier Discovery Report | " + b.product,
      Author: "KK Procurement Solutions",
    },
  });
  doc.registerFont("R",regular);
  doc.registerFont("B",bold);
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.once("end", () => resolve(Buffer.concat(chunks)));
    doc.once("error", reject);
  });
  const ink = "#102F38",
    teal = "#00695F",
    muted = "#465E64",
    line = "#CCDCD9",
    pale = "#E6F3EF",
    amber = "#854410";
  const text = (
    s: string,
    x: number,
    y: number,
    width: number,
    size = 10,
    bold = false,
    color = ink,
    url?: string,
  ) => {
    doc
      .font(bold ? "B" : "R")
      .fontSize(size)
      .fillColor(color)
      .text(s, x, y, { width, lineGap: 1.4, link: url, underline: !!url });
    return doc.y;
  };
  const bar = (y: number) =>
    doc.moveTo(44, y).lineTo(568, y).lineWidth(0.65).strokeColor(line).stroke();
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const page = (section: string, title: string) => {
    doc.addPage();
    doc.rect(0, 0, 612, 5).fill(teal);
    doc.rect(44, 30, 29, 25).fill(teal);
    text("KK", 50, 34, 25, 11, true, "white");
    text("KK  PROCUREMENT SOLUTIONS", 83, 36, 261, 9, true);
    text(
      "SUPPLIER DISCOVERY   /   " +
        date.format(new Date(report.at)).toUpperCase(),
      359,
      36,
      212,
      8.3,
      true,
      muted,
    );
    bar(70);
    text(section.toUpperCase(), 44, 86, 524, 9, true, teal);
    return text(title, 44, 104, 524, 24, true) + 14;
  };
  const label = (s: string, x: number, y: number, w = 524) =>
    text(s.toUpperCase(), x, y, w, 8.5, true, teal);
  const height = (s: string, w: number, size: number, bold = false) =>
    doc
      .font(bold ? "B" : "R")
      .fontSize(size)
      .heightOfString(s, { width: w, lineGap: 1.4 });
  const more = (y: number, h: number, title: string) =>
    y + h > 729 ? page("Continued", title) : y;
  const id = (i: number) => String(i + 1).padStart(2, "0");
  const link = (r: (typeof rows)[number], x: number, y: number, w: number) =>
    text(
      new URL(r.url).hostname.replace(/^www\./, "") + "   /   " + r.date,
      x,
      y,
      w,
      9,
      true,
      teal,
      r.url,
    );
  const note = (title: string, body: string, y: number) => {
    const h =
      doc
        .font("R")
        .fontSize(10.5)
        .heightOfString(body, { width: 490, lineGap: 1.4 }) + 48;
    doc.rect(44, y, 524, h).fill(pale);
    doc.rect(44, y, 3, h).fill(teal);
    label(title, 61, y + 11, 490);
    text(body, 61, y + 28, 490, 10.5);
    return y + h + 17;
  };
  let y = page("01    /    Buying decision", b.product);
  y =
    text(
      b.specifications + "   /   " + b.materials,
      44,
      y - 7,
      524,
      11,
      true,
      teal,
    ) + 12;
  y = note("Recommendation", c.summary, y);
  y = more(y, 120, "Order requirements");
  for (const [i, [name, value]] of [
    ["Order size", b.orderQuantities],
    ["Annual forecast", b.annualVolume],
    ["Destination", b.delivery],
  ].entries()) {
    const x = 44 + i * 177;
    label(name, x, y, 165);
    text(value, x, y + 16, 165, 10.5, true);
  }
  y +=
    21 +
    Math.max(
      ...[b.orderQuantities, b.annualVolume, b.delivery].map((v) =>
        doc
          .font("B")
          .fontSize(10.5)
          .heightOfString(v, { width: 165, lineGap: 1.4 }),
      ),
    ) +
    16;
  y = more(y, 130, "Screening results");
  y =
    text(
      rows.length +
        " screened   /   " +
        leads.length +
        " shortlisted for verification",
      44,
      y,
      524,
      14,
      true,
    ) + 6;
  y =
    text(
      [
        c.scope,
        input.preferences.mode === modes[1] ? summary(input.preferences) : "",
      ]
        .join(" ")
        .trim(),
      44,
      y,
      524,
      10,
      false,
      muted,
    ) + 14;
  const tableHeader = () => {
    doc.rect(44, y, 524, 26).fill(ink);
    for (const [i, s] of [
      "Candidate",
      "Fit / 100",
      "Risk",
      "Reason to investigate",
    ].entries())
      text(s, [53, 210, 276, 367][i], y + 6, 201, 8.7, true, "white");
    y += 26;
  };
  tableHeader();
  for (const [i, r] of leads.entries()) {
    if (y > 637) {
      y = page("01    /    Comparison", "Shortlist continued");
      tableHeader();
    }
    const start = y + 9;
    const end = Math.max(
      text(id(i) + "   " + r.name, 53, start, 151, 10, true),
      text(String(r.score), 213, start, 52, 10.5, true, teal),
      text(r.risk, 276, start, 85, 9.5, true, amber),
      text(c[r.id + ".focus"], 367, start, 192, 9.5),
    );
    y = end + 9;
    bar(y);
  }
  y = more(
    y + 14,
    height(c.priority, 524, 10.5, true) + 68,
    "Interpreting the comparison",
  );
  y = text(c.priority, 44, y, 524, 10.5, true) + 12;
  text(
    "Fit combines product, process, quality, capacity and business checks. Unknown factors receive half credit. Public claims alone can earn up to 74/100. Small differences are a guide to research order. The scores do not measure the probability of successful delivery.",
    44,
    y,
    524,
    9.3,
    false,
    muted,
  );
  y = page("02    /    Supplier profiles", "What the evidence supports");
  y =
    text(
      "Each link opens a supplier source. Dates show when the evidence was reviewed. Locations and capabilities are supplier claims. No factory visits or supplier interviews took place.",
      44,
      y - 5,
      524,
      10,
      false,
      muted,
    ) + 14;
  for (const [i, r] of leads.entries()) {
    const k = r.id + ".";
    const details = ["facts", "gap", "ask"].reduce(
      (h, key) => h + height(c[k + key], 420, 9.8) + 4,
      0,
    );
    y = more(
      y,
      details +
        Math.max(
          height(id(i) + "   " + r.name, 318, 14, true),
          height(c[k + "site"], 202, 9.5, true) + 3,
        ) +
        45,
      "Supplier profiles",
    );
    bar(y);
    y += 9;
    const end = text(id(i) + "   " + r.name, 44, y, 318, 14, true);
    y =
      Math.max(end, text(c[k + "site"], 365, y + 3, 202, 9.5, true, teal)) + 2;
    y = link(r, 44, y, 524) + 8;
    for (const [key, name] of [
      ["facts", "Public evidence"],
      ["gap", "Open question"],
      ["ask", "Request"],
    ]) {
      text(name, 44, y, 99, 9.5, true, key === "gap" ? amber : teal);
      y = text(c[k + key], 148, y, 420, 9.8) + 4;
    }
    y += 7;
  }
  for (let first = 0; first < leads.length; first += 3) {
    const group = leads.slice(first, first + 3);
    y = page("03    /    Comparison", "Why the candidates rank this way");
    y =
      text(
        "The table shows what the reviewed sources support. A public claim signals a reason to investigate. It does not verify performance, booking availability or a supplier’s legal identity.",
        44,
        y - 4,
        524,
        10.5,
        false,
        muted,
      ) + 18;
    doc.rect(44, y, 524, 32).fill(ink);
    text("Assessment area", 53, y + 9, 175, 9.3, true, "white");
    for (const [i, r] of group.entries())
      text(
        id(first + i) + "   " + (r.name.length < 17 ? r.name : "See profile"),
        239 + i * 111,
        y + 9,
        109,
        8.7,
        true,
        "white",
      );
    y += 32;
    for (const [j, f] of group[0].factors.entries()) {
      text(f.label, 53, y + 8, 185, 9.5, true);
      for (const [i, r] of group.entries()) {
        const v = r.factors[j].basis;
        text(
          v === "Unknown" ? "Open" : v,
          239 + i * 111,
          y + 8,
          107,
          9,
          v !== "Unknown",
          v === "Unknown" ? muted : teal,
        );
      }
      y += 30;
      bar(y);
    }
    y += 15;
    y = note("What separates the options", c.difference, y);
    y = label("How to use the scores", 44, y) + 5;
    text(
      "Weights out of 100   /   Product 20, manufacturing 15, quality 15, capacity 10, business identity 10, finances 10, compliance 10, commercial terms 5 and responsiveness 5. Public evidence earns credit only for the specific features described. Open items carry half their weight pending independent checks.",
      44,
      y,
      524,
      9.6,
      false,
      muted,
    );
  }
  if (c.benchmark) {
    y = more(y + 14, 145, "Supplier benchmark");
    note("Named supplier benchmark", c.benchmark, y);
  }
  y = page("04    /    Buyer checklist", "Before you request samples");
  y =
    text(
      "Use the same requirements for every candidate. Ask for one dated response tied to a single style, production site and revision. Keep any unsupported item open.",
      44,
      y - 5,
      524,
      10.5,
      false,
      muted,
    ) + 18;
  for (const [i, [title, key]] of [
    ["Confirm the product specification", "spec"],
    ["Require measurable performance", "test"],
    ["Check capacity and delivery", "capacity"],
    ["Compare equivalent quotes", "quote"],
  ].entries()) {
    y = more(y, height(c[key], 480, 10.5) + 54, "Buyer checklist");
    bar(y);
    y += 12;
    doc.rect(44, y + 2, 28, 26).fill(pale);
    text(id(i), 51, y + 6, 22, 10, true, teal);
    y = text(title, 86, y, 480, 12.5, true) + 5;
    y = text(c[key], 86, y, 480, 10.5) + 15;
  }
  y = more(y, height(c.stop, 490, 10.5) + 48, "Decision rule");
  note("Decision rule", c.stop, y);
  if (others.length) {
    y = page("05    /    Search coverage", "Other suppliers considered");
    y =
      text(
        "These candidates remain outside the shortlist for this brief. Revisit them if the stated gaps close. Select a source domain to inspect the underlying page.",
        44,
        y - 5,
        524,
        10,
        false,
        muted,
      ) + 16;
    for (const r of others) {
      y = more(
        y,
        Math.max(
          height(r.name, 194, 10.5, true) + 21,
          height(c[r.id + ".reason"], 317, 9.8) + 16,
        ) + 17,
        "Other suppliers considered",
      );
      bar(y);
      y += 8;
      const a = text(r.name, 44, y, 194, 10.5, true);
      const after = link(r, 44, a + 3, 194);
      const right = text(
        r.decision.toUpperCase(),
        250,
        y,
        317,
        8.5,
        true,
        r.decision === "Conditional" ? amber : teal,
      );
      y =
        Math.max(after, text(c[r.id + ".reason"], 250, right + 2, 317, 9.8)) +
        9;
    }
    y = more(y + 4, 51, "Research limits");
    text(
      "Scope limits   /   This review covers the sources listed here. Pricing, minimum quantities, capacity reservations, transit times and compliance remain subject to verification. No supplier has been approved for purchase.",
      44,
      y,
      524,
      9.5,
      false,
      muted,
    );
  }
  if (c.commercialDate) {
    y = page("06    /    Commercial comparison", "Minimums and lead times");
    y =
      text(
        "Public terms reviewed " +
          date.format(new Date(c.commercialDate)) +
          ". These figures supplement the original scorecard. They exclude transit unless specified. Confirm a dated schedule for " +
          b.orderQuantities +
          " before relying on the ranges.",
        44,
        y,
        524,
        10,
        false,
        muted,
      ) + 17;
    for (const r of leads) {
      const get = (s: string) => c[r.id + "." + s];
      const cells = [
        ["Minimum order", "minimum"],
        ["Sample", "sample"],
        ["Bulk production", "bulk"],
      ];
      const h = Math.max(...cells.map(([, k]) => height(get(k), 164, 9.6)));
      y = more(
        y,
        69 +
          height(r.name, 287, 13, true) +
          h +
          height(get("output"), 424, 9.6),
        "Minimums and lead times",
      );
      bar(y);
      text(
        "Published terms",
        337,
        y + 9,
        104,
        9,
        true,
        teal,
        get("productUrl"),
      );
      text(
        "Capacity source",
        459,
        y + 9,
        109,
        9,
        true,
        teal,
        get("factoryUrl"),
      );
      y = text(r.name, 44, y + 6, 287, 13, true) + 8;
      cells.forEach(([title, k], i) => {
        const x = 44 + i * 179;
        label(title, x, y, 164);
        text(get(k), x, y + 16, 164, 9.6);
      });
      y += h + 25;
      label("Capacity", 44, y, 94);
      y = text(get("output"), 144, y, 424, 9.6) + 12;
    }
    y = more(y, 100, "Comparing timelines");
    note(
      "Compare arrival dates",
      "Ask each factory to work back from the same arrival date in " +
        b.delivery +
        ". Include sampling, revisions, inspection and transport. A fast production estimate can still mean a later delivery.",
      y,
    );
    y = page("07    /    Supplier directory", "Contacts and factory locations");
    y = note("Country exposure", c.geography, y);
    for (const r of leads) {
      const get = (s: string) => c[r.id + "." + s];
      const contacts = [
        get("email") === "Unlisted" ? "Email unlisted" : get("email"),
        get("phone") === "Unlisted" ? "Phone unlisted" : get("phone"),
      ].join("    /    ");
      y = more(
        y,
        59 +
          height(r.name, 354, 13, true) +
          height(contacts, 524, 10, true) +
          height(get("route"), 524, 10) +
          height(get("verification"), 524, 9.3),
        "Contacts and factory locations",
      );
      bar(y);
      text(
        "Open inquiry page",
        455,
        y + 11,
        113,
        9,
        true,
        teal,
        get("contactUrl"),
      );
      y = text(r.name, 44, y + 8, 354, 13, true) + 5;
      y = text(contacts, 44, y, 524, 10, true, teal) + 6;
      y = text(get("route"), 44, y, 524, 10) + 5;
      y = text(get("verification"), 44, y, 524, 9.3, false, amber) + 20;
    }
    y = page("08    /    Buyer template", "Request for quotation");
    y =
      text(
        "Fill in the brackets and send a separate copy to each supplier you choose.",
        44,
        y,
        524,
        10,
        false,
        muted,
      ) + 12;
    bar(y);
    y += 10;
    for (const block of rfqText(b, c.rfqDetails).split("\n\n")) {
      const [head, ...body] = block.split("\n");
      const bold = /^([1-4]\. |Subject:)/.test(head);
      y = more(
        y,
        height(head, 524, 10, bold) + height(body.join("\n"), 524, 10) + 6,
        "Request for quotation",
      );
      y = text(head, 44, y, 524, 10, bold, bold ? teal : ink);
      if (body.length) y = text(body.join("\n"), 44, y, 524, 10);
      y += 5;
    }
    y = more(y + 7, 119, "Optional sourcing support");
    note(
      "Want help with the next step?",
      "Email KK Procurement Solutions at contact@kk-procurement-solutions.com with your preferred supplier, target arrival date and biggest open question. We can interview finalists, coordinate an independent factory audit, negotiate terms or help your team finalize the contract and purchase order. We’ll agree on scope and fees with you before any work begins.",
      y,
    );
  }
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    bar(740);
    text(
      process.env.KK_HOSTED_SANDBOX === "true" ? "SANDBOX    /    SUPPLIER DISCOVERY" : "SUPPLIER DISCOVERY    /    DESK RESEARCH",
      44,
      752,
      435,
      8.5,
      true,
      muted,
    );
    text(
      id(i) + "    /    " + String(count).padStart(2, "0"),
      517,
      752,
      60,
      8.5,
      true,
      teal,
    );
  }
  doc.end();
  return finished;
}
