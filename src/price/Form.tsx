"use client";
import { useState } from "react";
import { blank, labels, extract, parseBrief, type Fields } from "./model";
import { readNotice } from "./read";
export const exampleNotice =
  "Product: Powder-coated furniture brackets\nCurrent unit price: $8.50\nAnnual volume: 100,000 units\nPrice increase: 12%\nEffective date: 2027-02-01\nWe are adjusting prices due to higher material, labor and freight costs.";
export function Form({
  orgs,
  action,
  review,
}: {
  orgs: { id: string; name: string }[];
  action?: (form: FormData) => Promise<void>;
  review?: (fields: Fields) => void;
}) {
  const [raw, paste] = useState(""),
    [fields, set] = useState(blank),
    [notice, msg] = useState(""),
    [busy, wait] = useState(false),
    [ok, confirm] = useState(false);
  function detect(text: string) {
    paste(text);
    confirm(false);
    const found = extract(text);
    set(found);
    const count = Object.values(found).filter(Boolean).length;
    msg(
      count
        ? count +
            " fields detected. Check each value against the notice and fill the gaps."
        : "No clear values found. Enter them manually.",
    );
  }
  return (
    <div className="price149" id="intake" data-clarity-mask="true">
      <div>
        <small>PRIVATE INTAKE · TEST MODE</small>
        <h1>Review a price increase</h1>
        <p>
          Use fictional data for this test. Extraction runs in your browser.
          Only the confirmed form fields below go to KK. The original document
          stays on your device.
        </p>
        <section>
          <h2>1. Read the supplier notice</h2>
          <label>
            Text PDF or TXT · up to 3 MB and 12 PDF pages
            <input
              type="file"
              disabled={busy}
              accept=".pdf,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                wait(true);
                msg("Reading…");
                set(blank);
                paste("");
                confirm(false);
                try {
                  detect(await readNotice(file));
                } catch {
                  msg(
                    "Could not read this file. For scans, protected PDFs or longer documents, paste the text or use manual entry.",
                  );
                } finally {
                  wait(false);
                }
              }}
            />
          </label>
          <label>
            Or paste notice text
            <textarea
              disabled={busy}
              value={raw}
              maxLength={60000}
              onChange={(e) => {
                paste(e.target.value);
                confirm(false);
                msg("Extract again or correct the fields below.");
              }}
            />
          </label>
          <button
            type="button"
            disabled={busy || !raw}
            onClick={() => detect(raw)}
          >
            Extract and replace fields
          </button>{" "}
          <button
            type="button"
            disabled={busy}
            onClick={() => detect(exampleNotice)}
          >
            Use example
          </button>
          <p role="status">{notice}</p>
        </section>
        <form
          action={action}
          onSubmit={(e) => {
            const b = parseBrief(new FormData(e.currentTarget));
            if (!b || review || !action) e.preventDefault();
            if (!b) {
              msg(
                "Check the USD price, annual units, increase, date, rationale and confirmation.",
              );
              return;
            }
            review?.(b);
          }}
        >
          <h2>2. Confirm your request</h2>
          <label>
            Workspace
            <select name="org" required>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          {(Object.keys(labels) as (keyof Fields)[]).map((k) => {
            const props = {
              name: k,
              required: k !== "date",
              value: fields[k],
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => {
                confirm(false);
                set({ ...fields, [k]: e.target.value });
              },
            };
            return (
              <label key={k}>
                {labels[k]}
                {k === "date" ? " · optional" : ""}
                {k === "reason" ? (
                  <textarea
                    {...props}
                    maxLength={2000}
                    placeholder="What did the supplier cite? Add known cost shares, baseline dates, and any specific questions."
                  />
                ) : (
                  <input
                    {...props}
                    maxLength={120}
                    type={
                      k === "date" ? "date" : k === "part" ? "text" : "number"
                    }
                    min={k === "date" || k === "part" ? undefined : 0}
                    step={k === "units" ? 1 : "any"}
                  />
                )}
              </label>
            );
          })}
          {Number(fields.price) > 0 &&
            Number(fields.units) > 0 &&
            Number(fields.increase) > 0 && (
              <p>
                Additional annual spend at this volume ·{" "}
                <b>
                  {(
                    (Number(fields.price) *
                      Number(fields.units) *
                      Number(fields.increase)) /
                    100
                  ).toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD",
                  })}
                </b>
              </p>
            )}
          <label>
            <input
              type="checkbox"
              required
              checked={ok}
              name="confirmed"
              onChange={(e) => confirm(e.target.checked)}
            />{" "}
            I checked the values and understand this is a $149 sandbox request.
            No payment is due until staff approves the scope.
          </label>
          <button disabled={busy || !ok}>Submit for scope review →</button>
        </form>
      </div>
    </div>
  );
}
