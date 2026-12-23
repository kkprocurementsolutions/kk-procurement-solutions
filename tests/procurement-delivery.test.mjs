import test from "node:test";
import assert from "node:assert/strict";
import { reportDeliveryEstimate, reportWindow } from "../src/procurement/report-delivery.ts";

test("discovery estimates run from scope approval and skip weekends", () => {
  assert.equal(reportDeliveryEstimate, "3–5 business days after scope approval");
  assert.equal(reportWindow("2026-12-17T17:00:00Z").dates, "Dec 22, 2026 – Dec 24, 2026");
  assert.equal(reportWindow("2026-12-12T17:00:00Z").dates, "Dec 16, 2026 – Dec 18, 2026");
  assert.equal(reportWindow("invalid"), null);
});

test("Eastern dates survive DST and flag delays only after the fifth day", () => {
  const approved = "2026-03-06T04:45:00Z"; // Thursday evening in New York
  assert.deepEqual(reportWindow(approved, new Date("2026-03-13T03:59:59Z")), {
    dates: "Mar 10, 2026 – Mar 12, 2026", overdue: false,
  });
  assert.equal(reportWindow(approved, new Date("2026-03-13T04:00:00Z")).overdue, true);
});
