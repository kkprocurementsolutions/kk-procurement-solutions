import assert from "node:assert/strict";
import test from "node:test";
import Stripe from "stripe";
import { canReplaceSession, liveCheckoutProduct, paidReportSession, paidTestSession, testCheckoutProduct } from "../src/procurement/checkout-event.ts";

const order = "00000000-0000-4000-8000-000000000001";
const project = "00000000-0000-4000-8000-000000000002";
const session = {
  id: "cs_test_fixture",
  object: "checkout.session",
  livemode: false,
  mode: "payment",
  status: "complete",
  payment_status: "paid",
  amount_total: 19900,
  currency: "usd",
  client_reference_id: order,
  metadata: { order_id: order, project_id: project, product: testCheckoutProduct },
};
const event = (data = session) => ({
  id: "evt_fixture",
  type: "checkout.session.completed",
  livemode: false,
  data: { object: data },
});

test("only the paid test session for the approved product can confirm an order", () => {
  assert.deepEqual(paidTestSession(event()), { order, project, session: session.id, event: "evt_fixture" });
  for (const patch of [
    { livemode: true }, { id: "cs_live_fixture" }, { status: "open" },
    { payment_status: "unpaid" }, { amount_total: 19899 }, { currency: "eur" },
    { client_reference_id: project }, { metadata: { ...session.metadata, project_id: "invalid" } },
  ]) assert.equal(paidTestSession(event({ ...session, ...patch })), null);
  assert.equal(paidTestSession({ ...event(), livemode: true }), null);
  assert.equal(paidTestSession({ ...event(), type: "checkout.session.expired" }), null);
});

test("Stripe rejects edits to a signed checkout webhook body", () => {
  const stripe = new Stripe("sk_test_fixture");
  const secret = "whsec_fixture";
  const payload = JSON.stringify(event());
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  assert.ok(paidTestSession(stripe.webhooks.constructEvent(payload, header, secret)));
  assert.throws(() => stripe.webhooks.constructEvent(payload.replace("19900", "19899"), header, secret));
});

test("live confirmation requires a paid live session for the live report", () => {
  const liveSession = {
    ...session,
    id: "cs_live_fixture",
    livemode: true,
    metadata: { ...session.metadata, product: liveCheckoutProduct },
  };
  const liveEvent = { ...event(liveSession), livemode: true };
  assert.deepEqual(paidReportSession(liveEvent, true), {
    order, project, session: liveSession.id, event: "evt_fixture",
  });
  for (const product of ["rfq-supplier-comparison", "procurement-savings-tracker", "advanced-landed-cost-calculator"]) {
    const metadata = { ...liveSession.metadata, store: "kk-digital-store", product };
    assert.equal(paidReportSession({ ...liveEvent, data: { object: { ...liveSession, metadata } } }, true), null);
  }
  assert.equal(paidTestSession(liveEvent), null);
  assert.equal(paidReportSession(event(), true), null);
  assert.equal(paidReportSession({
    ...liveEvent, data: { object: { ...liveSession, metadata: session.metadata } },
  }, true), null);
});

test("replace only the matching expired unpaid Stripe session", () => {
  const prior = { ...session, status: "expired", payment_status: "unpaid" };
  const record = { id: order, project_id: project, stripe_session_id: prior.id };
  assert.equal(canReplaceSession(prior, record, false), true);
  for (const patch of [
    { status: "open" }, { status: "complete" }, { payment_status: "paid" },
    { livemode: true }, { id: "cs_test_other" }, { client_reference_id: project },
    { metadata: null }, { metadata: { ...prior.metadata, project_id: order } },
  ]) assert.equal(canReplaceSession({ ...prior, ...patch }, record, false), false);
});
