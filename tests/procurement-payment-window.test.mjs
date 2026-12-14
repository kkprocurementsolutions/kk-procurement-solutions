import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Run the real server action in this test worker without network access.
// Replace Next's redirect and the two server boundaries before importing it.
const fixture = new URL(import.meta.url);
const doubles = new Set([
  "next/navigation",
  "@/src/procurement/portal-session",
  "@/src/procurement/stripe-checkout",
]);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (doubles.has(name)) return { shortCircuit: true, url: fixture.href };
    if (name.startsWith("@/src/procurement/")) {
      return {
        shortCircuit: true,
        url: new URL("../" + name.slice(2) + ".ts", fixture).href,
      };
    }
    return next(name, context);
  },
});
class Redirect extends Error {}
export function redirect(url) {
  throw new Redirect(url);
}
export async function requirePortalUser() {
  return { client: {} };
}
export async function findReportOrder() {
  return { data: structuredClone(order) };
}
export function reportCheckoutConfig(live) {
  assert.equal(live, false);
  return enabled
    ? {
        stripe: { checkout: { sessions } },
        database,
        origin: "http://localhost",
      }
    : null;
}
const id = "00000000-0000-4000-8000-000000000001";
const project = "00000000-0000-4000-8000-000000000002";
let order;
let enabled = true;
const attempts = new Map();
const stored = new Map();
const sessions = {
  retrieve: async (key) => stored.get(key),
  async create(params, { idempotencyKey }) {
    if (!attempts.has(idempotencyKey)) {
      const key = "cs_test_" + attempts.size;
      attempts.set(idempotencyKey, key);
      stored.set(key, {
        id: key,
        url: "https://checkout.stripe.com/" + key,
        status: "open",
        livemode: false,
        payment_status: "unpaid",
        amount_total: params.line_items[0].price_data.unit_amount,
        currency: params.line_items[0].price_data.currency,
        metadata: params.metadata,
        client_reference_id: params.client_reference_id,
      });
    }
    return stored.get(attempts.get(idempotencyKey));
  },
};
const database = {
  from() {
    const filters = [];
    let patch;
    return {
      update(values) {
        patch = values;
        return this;
      },
      eq(k, v) {
        filters.push(() => order[k] === v);
        return this;
      },
      is(k, v) {
        return this.eq(k, v);
      },
      or(expression) {
        filters.push(() =>
          expression
            .split(",")
            .includes(
              "stripe_session_id." +
                (order.stripe_session_id
                  ? "eq." + order.stripe_session_id
                  : "is.null"),
            ),
        );
        return this;
      },
      select() {
        return this;
      },
      async maybeSingle() {
        if (!filters.every((f) => f())) return { data: null };
        Object.assign(order, patch);
        return { data: { id } };
      },
    };
  },
};

test("checkout action enforces deadlines and reuses one payable session across retries", async (t) => {
  process.env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED = "false";
  t.after(() => hooks.deregister());
  const { startReportCheckout } =
    await import("../app/portal/checkout-actions.ts");
  const start = () =>
    startReportCheckout(id, project).catch((error) => {
      if (error instanceof Redirect) return error.message;
      throw error;
    });
  assert.match((await start()).error, /approval/);
  order = {
    id,
    project_id: project,
    amount_cents: 19900,
    currency: "usd",
    paid_at: null,
    stripe_session_id: null,
    checkout_until: new Date(0).toISOString(),
  };
  assert.match((await start()).error, /expired/);
  order.checkout_until = new Date(Date.now() + 86400000).toISOString();
  enabled = false;
  assert.match((await start()).error, /unavailable/);
  assert.equal(attempts.size, 0);
  enabled = true;
  const first = "https://checkout.stripe.com/cs_test_0";
  assert.deepEqual(await Promise.all([start(), start()]), [first, first]);
  assert.equal(await start(), first);
  const session = stored.get(order.stripe_session_id);
  session.status = "complete";
  assert.match((await start()).error, /closed/);
  assert.equal(attempts.size, 1);
  session.status = "expired";
  assert.equal(await start(), "https://checkout.stripe.com/cs_test_1");
  order.checkout_until = new Date(0).toISOString();
  assert.match((await start()).error, /expired/);
  order.paid_at = new Date().toISOString();
  assert.match(await start(), /^\/portal\//);
  assert.equal(attempts.size, 2);
});
