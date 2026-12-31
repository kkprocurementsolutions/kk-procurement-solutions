import test from "node:test";
import assert from "node:assert/strict";
import {
  sandboxOrigin,
  verified,
  checkoutParams,
  extract,
  parseBrief,
} from "../src/price/model.ts";
const testEnv = {
  KK_PRICE_SANDBOX: "true",
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
  KK_PRICE_TEST_ORIGIN: "http://localhost:3786",
};
test("isolates checkout and intake from production", () => {
  assert.equal(sandboxOrigin(testEnv), testEnv.KK_PRICE_TEST_ORIGIN);
  for (const patch of [
    { VERCEL_ENV: "production" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co" },
    { KK_PRICE_TEST_ORIGIN: "https://attacker.invalid" },
    { KK_PRICE_SANDBOX: "false" },
  ])
    assert.equal(sandboxOrigin({ ...testEnv, ...patch }), null);
});
test("validates intended order and USD amount using provider data", () => {
  const params = checkoutParams("A", testEnv.KK_PRICE_TEST_ORIGIN);
  assert.equal(params.line_items[0].price_data.unit_amount, 14900);
  const s = {
    ...params,
    id: "cs_test_abc",
    livemode: false,
    currency: "usd",
    amount_total: 14900,
  };
  assert(verified(s, "A"));
  for (const patch of [
    { livemode: true },
    { id: "cs_live_abc" },
    { amount_total: 14899 },
    { client_reference_id: "B" },
    { currency: "eur" },
    { metadata: {} },
  ])
    assert(!verified({ ...s, ...patch }, "A"));
});
test("extracts explicit terms and leaves ambiguous amounts blank", () => {
  const fields = extract(
    "Item: Latch\nOld price: $3.25\nAnnual volume: 10,000 units\nIncrease of 5%\nEffective 2027-03-01",
  );
  assert.deepEqual(fields, {
    part: "Latch",
    price: "3.25",
    units: "10000",
    increase: "5",
    date: "2027-03-01",
    reason: "",
  });
  assert.equal(extract("Increase: 10%\nIncrease: 8%").increase, "");
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  f.set("reason", "Steel");
  assert.equal(parseBrief(f), null);
  f.set("confirmed", "on");
  assert(parseBrief(f));
  for (const [k, v] of [
    ["date", "2027-02-30"],
    ["price", "0"],
    ["increase", "NaN"],
    ["units", "-1"],
  ]) {
    const old = f.get(k);
    f.set(k, v);
    assert.equal(parseBrief(f), null);
    f.set(k, old);
  }
});
test("uses only the generated preview host with the designated sandbox", () => {
  const preview = {
    KK_PRICE_SANDBOX: "true",
    VERCEL_ENV: "preview",
    VERCEL_URL: "kk-preview.vercel.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://wkwgaboghnoguwxjihxo.supabase.co",
  };
  assert.equal(sandboxOrigin(preview), "https://kk-preview.vercel.app");
  for (const patch of [
    { VERCEL_ENV: "production" },
    { VERCEL_URL: "evil.example" },
    { KK_PRICE_TEST_ORIGIN: "https://different.vercel.app" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co" },
  ]) assert.equal(sandboxOrigin({ ...preview, ...patch }), null);
});
