import test from "node:test";
import assert from "node:assert/strict";
import {
  readBrief,
  example,
  header,
  readPurchases,
} from "../src/procurement/savings.ts";

test("furniture excerpt totals and inclusive purchasing period", () => {
  const form = new FormData();
  form.set("goal", "Compare hinge pricing");
  form.set("csv", example);
  form.set("start", "2025-12");
  form.set("end", "2026-11");
  const b = readBrief(form);
  assert.deepEqual(
    [b.cents, b.lines, b.categories, b.suppliers],
    [34800000, 4, 2, 4],
  );
  for (const end of ["2026-04", "2026-12", "2026-13", ""]) {
    form.set("end", end);
    assert.throws(() => readBrief(form));
  }
});

test("reject unsupported or unsafe purchase rows", () => {
  const row = "Hardware,A,H35,each,12,2.40";
  for (const csv of [
    header,
    row,
    row.replace("A,", "=1,"),
    row.replace("12,", "-2,"),
    row + "9",
    Array(1001).fill(row).join("\n"),
  ]) {
    assert.throws(() => readPurchases(csv === row ? csv : header + "\n" + csv));
  }
});

import { paymentState } from "../src/procurement/savings-payment.ts";

test("assessment delivery requires a matching paid sandbox charge", () => {
  const charge = {
    paid: true,
    livemode: false,
    currency: "usd",
    amount_captured: 29900,
    amount_refunded: 0,
  };
  const session = {
    id: "cs_test_fixture",
    mode: "payment",
    livemode: false,
    amount_total: 29900,
    currency: "usd",
    metadata: { product: "savings", assessment: "A" },
    status: "complete",
    payment_status: "paid",
    payment_intent: {
      status: "succeeded",
      livemode: false,
      latest_charge: charge,
    },
  };
  const check = (changes = {}) => paymentState({ ...session, ...changes }, "A");
  assert.equal(check(), "paid");
  assert.equal(paymentState(session, "B"), "unverified");
  for (const changes of [
    { livemode: true },
    { amount_total: 19900 },
    { currency: "eur" },
    { payment_intent: null },
    { payment_status: "unpaid" },
    { metadata: { product: "sourcing", assessment: "A" } },
  ])
    assert.equal(check(changes), "unverified");
  charge.amount_refunded = 5000;
  assert.equal(check(), "partial");
  charge.amount_refunded = 29900;
  assert.equal(check(), "refunded");
});

import {
  savingsSandbox,
  savingsIntakeTable,
} from "../src/procurement/portal-config.ts";
test("only local and verified KK sandbox databases can expose savings", (t) => {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  process.env = {
    KK_PROCUREMENT_PORTAL_ENABLED: "true",
    KK_SAVINGS_SANDBOX: "true",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
  };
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

import Stripe from "stripe";
import { eventObservation } from "../src/procurement/savings-payment.ts";

test("signed savings events reconcile against current session, including late completion", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const metadata = { assessment: id, product: "savings" };
  const charge = {
    paid: true,
    livemode: false,
    currency: "usd",
    amount_captured: 29900,
    amount_refunded: 5000,
  };
  const pi = {
    id: "pi_test",
    status: "succeeded",
    livemode: false,
    metadata,
    latest_charge: charge,
  };
  const session = {
    id: "cs_test_example",
    mode: "payment",
    livemode: false,
    amount_total: 29900,
    currency: "usd",
    metadata,
    status: "complete",
    payment_status: "paid",
    payment_intent: pi,
  };
  const api = {
    paymentIntents: { retrieve: async () => pi },
    checkout: { sessions: { retrieve: async () => session } },
  };
  const saved = async () => session.id;
  const event = {
    id: "evt_example",
    type: "refund.created",
    livemode: false,
    data: { object: { payment_intent: pi.id } },
  };
  const payload = JSON.stringify(event);
  const secret = "whsec_" + crypto.randomUUID();
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
  const signed = Stripe.webhooks.constructEvent(payload, header, secret);
  assert.throws(() =>
    Stripe.webhooks.constructEvent(payload + " ", header, secret),
  );
  assert.equal(
    (await eventObservation(signed, api, saved)).refunded_cents,
    5000,
  );
  assert.equal(
    await eventObservation({ ...signed, livemode: true }, api, saved),
    null,
  );
  await assert.rejects(eventObservation(signed, api, async () => null));
  charge.amount_refunded = 29900;
  const late = {
    ...event,
    type: "checkout.session.completed",
    data: { object: session },
  };
  assert.equal(
    (await eventObservation(late, api, saved)).observed_status,
    "refunded",
  );
  assert.equal(
    await eventObservation(late, api, async () => "cs_test_other"),
    null,
  );
  metadata.product = "other";
  assert.equal(await eventObservation(signed, api, saved), null);
});

import { savingsTestOrigin } from "../src/procurement/portal-config.ts";
test("checkout returns only to a canonical local or matching preview origin", (t) => {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  process.env = {
    KK_PROCUREMENT_PORTAL_ENABLED: "true",
    KK_SAVINGS_SANDBOX: "true",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
    NEXT_PUBLIC_SUPABASE_URL: "https://wkwgaboghnoguwxjihxo.supabase.co",
    KK_SAVINGS_TEST_ORIGIN: "http://127.0.0.1:3786",
  };
  assert.equal(savingsTestOrigin(), process.env.KK_SAVINGS_TEST_ORIGIN);
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL_URL = "kk-build.vercel.app";
  process.env.VERCEL_BRANCH_URL = "kk-review.vercel.app";
  for (const bad of [
    "http://127.0.0.1:3786",
    "https://kk-build.vercel.app/path",
    "https://kk-build.vercel.app.example.com",
    "https://kk-procurement-solutions.com",
    "https://different.vercel.app",
    "https://user@kk-review.vercel.app",
    "http://kk-review.vercel.app",
  ]) {
    process.env.KK_SAVINGS_TEST_ORIGIN = bad;
    assert.equal(savingsTestOrigin(), null);
  }
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
    process.env.KK_SAVINGS_TEST_ORIGIN = "https://" + host;
    assert.equal(savingsTestOrigin(), "https://" + host);
  }
  process.env.VERCEL_ENV = "production";
  assert.equal(savingsTestOrigin(), null);
});

import {
  livePaymentState,
  liveEventObservation,
} from "../src/procurement/savings-payment.ts";

test("assessment verifier isolates live orders, reconciles refunds and rejects mismatched intents", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const metadata = { assessment: id, product: "savings" };
  const charge = {
    paid: true,
    livemode: true,
    amount_captured: 29900,
    currency: "usd",
    amount_refunded: 0,
  };
  const pi = {
    id: "pi_fixture",
    livemode: true,
    status: "succeeded",
    metadata,
    amount_received: 29900,
    currency: "usd",
    latest_charge: charge,
  };
  const session = {
    id: "cs_live_fixture",
    livemode: true,
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    amount_total: 29900,
    currency: "usd",
    metadata,
    payment_intent: pi,
  };
  assert.equal(paymentState(session, id), "unverified");
  assert.equal(livePaymentState(session, id), "paid");
  for (const change of [
    { livemode: false },
    { id: "cs_test_fixture" },
    { payment_intent: { ...pi, metadata: { product: "sourcing" } } },
    {
      payment_intent: { ...pi, latest_charge: { ...charge, livemode: false } },
    },
    { amount_total: 19900 },
  ])
    assert.equal(livePaymentState({ ...session, ...change }, id), "unverified");
  const api = {
    paymentIntents: { retrieve: async () => pi },
    checkout: { sessions: { retrieve: async () => session } },
  };
  const event = {
    livemode: true,
    id: "evt_fixture",
    type: "refund.updated",
    data: { object: { payment_intent: pi.id } },
  };
  const saved = async () => session.id;
  assert.equal(
    await liveEventObservation({ ...event, livemode: false }, api, saved),
    null,
  );
  assert.equal(
    await liveEventObservation(event, api, async () => "cs_test_fixture"),
    null,
  );
  for (const [amount, state] of [
    [5000, "partial"],
    [29900, "refunded"],
  ]) {
    charge.amount_refunded = amount;
    assert.equal(
      (await liveEventObservation(event, api, saved)).observed_status,
      state,
    );
  }
});

test("production intake is opt-in and cannot enable sandbox checkout", (t) => {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  const live = {
    KK_PROCUREMENT_PORTAL_ENABLED: "true",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
    NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co",
    VERCEL_ENV: "production",
    VERCEL_PROJECT_ID: "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl",
    KK_SAVINGS_TEST_ORIGIN: "http://localhost:3786",
    KK_SAVINGS_LIVE_INTAKE_ENABLED: "true",
  };
  process.env = { ...live };
  assert.equal(savingsIntakeTable(), "savings_live_assessments");
  assert.equal(savingsTestOrigin(), null);
  for (const override of [
    { VERCEL_ENV: "preview" },
    { VERCEL_PROJECT_ID: "another" },
    { KK_SAVINGS_SANDBOX: "true" },
    { KK_SAVINGS_LIVE_INTAKE_ENABLED: undefined },
    { NEXT_PUBLIC_SUPABASE_URL: "https://wkwgaboghnoguwxjihxo.supabase.co" },
    { KK_PROCUREMENT_PORTAL_ENABLED: "false" },
  ]) {
    process.env = { ...live, ...override };
    assert.equal(savingsIntakeTable(), null);
    assert.equal(savingsTestOrigin(), null);
  }
});

import {
  savingsCheckoutEnabled,
  savingsReview,
} from "../src/procurement/portal-config.ts";
test("review can show the sample without intake or checkout and live checkout fails closed", (t) => {
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    VERCEL_ENV: "production",
    VERCEL_PROJECT_ID: "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl",
    KK_SAVINGS_REVIEW_ENABLED: "true",
    KK_PROCUREMENT_PORTAL_ENABLED: "true",
    NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
  };
  assert.equal(savingsReview(), true);
  assert.equal(savingsIntakeTable(), null);
  assert.equal(savingsCheckoutEnabled(), false);
  Object.assign(process.env, {
    KK_SAVINGS_LIVE_INTAKE_ENABLED: "true",
    KK_SAVINGS_LIVE_WEBHOOK_ENABLED: "true",
    KK_SAVINGS_STRIPE_LIVE_KEY: "rk_live_fixture",
    KK_SAVINGS_STRIPE_LIVE_WEBHOOK_SECRET: "whsec_fixture",
    KK_SAVINGS_LIVE_CHECKOUT_ENABLED: "false",
  });
  assert.equal(savingsCheckoutEnabled(), false);
  process.env.KK_SAVINGS_LIVE_CHECKOUT_ENABLED = "true";
  assert.equal(savingsCheckoutEnabled(), true);
  for (const k of [
    "KK_SAVINGS_LIVE_WEBHOOK_ENABLED",
    "KK_SAVINGS_LIVE_INTAKE_ENABLED",
    "KK_SAVINGS_STRIPE_LIVE_KEY",
    "KK_SAVINGS_STRIPE_LIVE_WEBHOOK_SECRET",
    "VERCEL_PROJECT_ID",
    "VERCEL_ENV",
    "NEXT_PUBLIC_SUPABASE_URL",
  ]) {
    const v = process.env[k];
    delete process.env[k];
    assert.equal(savingsCheckoutEnabled(), false);
    process.env[k] = v;
  }
});
