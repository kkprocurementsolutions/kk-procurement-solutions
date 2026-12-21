import test from "node:test";
import assert from "node:assert/strict";
import { readBrief, example, header, readPurchases } from "../src/procurement/savings.ts";

test("furniture excerpt totals and inclusive purchasing period", () => {
  const form = new FormData();
  form.set("goal", "Compare hinge pricing");
  form.set("csv", example);
  form.set("start", "2025-12");
  form.set("end", "2026-11");
  const b = readBrief(form);
  assert.deepEqual([b.cents, b.lines, b.categories, b.suppliers], [34800000, 4, 2, 4]);
  for (const end of ["2026-04", "2026-12", "2026-13", ""]) {
    form.set("end", end);
    assert.throws(() => readBrief(form));
  }
});

test("reject unsupported or unsafe purchase rows", () => {
  const row = "Hardware,A,H35,each,12,2.40";
  for (const csv of [header, row, row.replace("A,", "=1,"), row.replace("12,", "-2,"), row+"9", Array(1001).fill(row).join("\n")]) {
    assert.throws(() => readPurchases(csv === row ? csv : header+"\n"+csv));
  }
});

import { paymentState } from "../src/procurement/savings-payment.ts";

test("assessment delivery requires a matching paid sandbox charge", () => {
  const charge = { paid: true, livemode: false, currency: "usd", amount_captured: 29900, amount_refunded: 0 };
  const session = {
    id: "cs_test_fixture", mode: "payment", livemode: false, amount_total: 29900, currency: "usd",
    metadata: { product: "savings", assessment: "A" }, status: "complete", payment_status: "paid",
    payment_intent: { status: "succeeded", livemode: false, latest_charge: charge },
  };
  const check = (changes = {}) => paymentState({ ...session, ...changes }, "A");
  assert.equal(check(), "paid");
  assert.equal(paymentState(session, "B"), "unverified");
  for (const changes of [
    { livemode: true }, { amount_total: 19900 }, { currency: "eur" }, { payment_intent: null },
    { payment_status: "unpaid" }, { metadata: { product: "sourcing", assessment: "A" } },
  ]) assert.equal(check(changes), "unverified");
  charge.amount_refunded = 5000;
  assert.equal(check(), "partial");
  charge.amount_refunded = 29900;
  assert.equal(check(), "refunded");
});

import { savingsSandbox } from "../src/procurement/portal-config.ts";
test("only local and verified KK sandbox databases can expose savings", (t) => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = { KK_PROCUREMENT_PORTAL_ENABLED: "true", KK_SAVINGS_SANDBOX: "true", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" };
  for (const [url, expected] of [
    ["http://127.0.0.1:54321", true],
    ["https://wugnlrrdohzuvcacrmhf.supabase.co", false],
    ["https://wkwgaboghnoguwxjihxo.supabase.co", true],
  ]) {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    assert.equal(savingsSandbox(), expected);
  }
  process.env.VERCEL_ENV = "production";
  assert.equal(savingsSandbox(), false);
});
