// Isolated route tests. No network, real credentials, customer data or paid files.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const __dirname = import.meta.dirname;
const assert = require("node:assert/strict");
const test = require("node:test");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Stripe = require("stripe");
const origin = "https://localhost:3786";
const secret = crypto.randomBytes(32).toString("hex");
const stripe = new Stripe("sk_test_fixture");
const env = {
  KK_STORE_ENABLED: "true",
  KK_STORE_ORIGIN: origin,
  KK_STORE_STRIPE_TEST_KEY: "sk_test_fixture",
  KK_STORE_STRIPE_WEBHOOK_SECRET: "whsec_" + secret,
  KK_STORE_SUPABASE_URL: "https://example.supabase.co",
  KK_STORE_SUPABASE_SECRET: secret,
  KK_STORE_LINK_SECRET: secret,
  KK_STORE_EMAIL_FROM: "test@example.org",
  RESEND_API_KEY: secret,
};
const rows = new Map(),
  sessions = new Map(),
  messages = [];
const realFiles = process.env.KK_VERIFY_PRODUCTS === "true";
const asset = (name) =>
  realFiles
    ? fs.readFileSync(path.resolve(__dirname, "../private/products", name))
    : Buffer.from(name);
let publicBucket = false,
  corrupt = false;
const db = {
  storage: {
    getBucket: async () => ({ data: { public: publicBucket } }),
    from: (bucket) => {
      assert.equal(bucket, "kk-digital-products");
      return {
        download: async (key) => {
          assert.ok(key.startsWith("1.0.0/"));
          return {
            data: new Blob([corrupt ? "wrong" : asset(path.basename(key))]),
          };
        },
      };
    },
  },
  from(table) {
    let id, change;
    return {
      async upsert(data) {
        if (table === "digital_product_revocations") {
          for (const r of rows.values())
            if (r.payment_intent_id === data.payment_intent_id)
              r.revoked_at = new Date().toISOString();
        } else if (!rows.has(data.session_id))
          rows.set(data.session_id, {
            ...data,
            paid_at: new Date().toISOString(),
          });
        return {};
      },
      update(v) {
        change = v;
        return this;
      },
      select() {
        return this;
      },
      eq(k, v) {
        id = v;
        if (change) Object.assign(rows.get(id), change);
        return this;
      },
      single() {
        return { data: rows.get(id) };
      },
      maybeSingle() {
        return this.single();
      },
    };
  },
};
let key;
let checkoutProof;
const mocks = {
  "server-only": {},
  "next/headers": { cookies: async () => ({ get: () => checkoutProof }) },
  "@supabase/supabase-js": { createClient: () => db },
  resend: {
    Resend: class {
      emails = {
        send: async (message) => {
          messages.push(message);
          return {};
        },
      };
    },
  },
  stripe: class {
    webhooks = stripe.webhooks;
    checkout = {
      sessions: {
        retrieve: async (id) => sessions.get(id),
        create: async (params) => {
          const id = "cs_test_" + crypto.randomBytes(12).toString("hex");
          key = id;
          const price = params.line_items[0].price_data;
          sessions.set(id, {
            id,
            metadata: params.metadata,
            customer_details: { email: "test@example.org" },
            payment_intent: { id: "pi_" + id, latest_charge: {} },
            livemode: false,
            mode: params.mode,
            status: "complete",
            payment_status: "paid",
            currency: price.currency,
            amount_total: price.unit_amount,
            amount_subtotal: price.unit_amount,
            line_items: { has_more: false, data: [{ price, quantity: 1 }] },
          });
          return { id, url: origin + "/fixture" };
        },
      },
    };
  },
};
function load(file) {
  const filename = path.resolve(__dirname, "..", file + ".ts");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;
  const out = {};
  function resolve(name) {
    if (name === "./checksums" && !realFiles)
      return {
        checksums: new Proxy(
          {},
          {
            get: (_, slug) =>
              crypto
                .createHash("sha256")
                .update(asset(slug + ".zip"))
                .digest("hex"),
          },
        ),
      };
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/")) return load(name.slice(2));
    if (name.startsWith("./")) return load(path.join(path.dirname(file), name));
    if (["node:crypto", "node:path", "next/server"].includes(name))
      return require(name);
    throw Error(name);
  }
  new Function("require", "exports", "process", code)(resolve, out, {
    env,
    cwd: () => "/fixtures",
  });
  return out;
}
const route = (name) => load("app/api/store/" + name + "/route").POST;
const checkout = route("checkout"),
  webhook = route("webhook"),
  download = route("download"),
  order = route("order");
const { termsVersion, bundle } = load("src/store/catalog");
const request = (body) =>
  new Request(origin, { method: "POST", headers: { origin }, body });
const start = (slug) =>
  checkout(request(JSON.stringify({ slug, termsVersion })));
function event(type, object, live = false) {
  const payload = JSON.stringify({ type, livemode: live, data: { object } });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: env.KK_STORE_STRIPE_WEBHOOK_SECRET,
  });
  return webhook(
    new Request(origin, {
      method: "POST",
      headers: { "stripe-signature": signature },
      body: payload,
    }),
  );
}
test("reject bundle, unsigned webhook and live events", async () => {
  assert.equal((await start(bundle)).status, 400);
  assert.equal((await webhook(request("{}"))).status, 400);
  assert.equal(
    (await event("checkout.session.completed", {}, true)).status,
    400,
  );
});
for (const [slug, price] of [
  ["rfq-supplier-comparison", 5900],
  ["procurement-savings-tracker", 4900],
  ["advanced-landed-cost-calculator", 3900],
]) {
  test(slug + " simulated checkout, replay, access and refund", async () => {
    const before = messages.length;
    const res = await start(slug);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie"), /HttpOnly/i);
    const session = sessions.get(key);
    assert.equal(session.amount_total, price);
    const { verifiedOrder } = load("src/store/server");
    const changed = structuredClone(session);
    changed.metadata.amount = "1";
    changed.amount_total =
      changed.amount_subtotal =
      changed.line_items.data[0].price.unit_amount =
        1;
    assert.equal(verifiedOrder(changed), null);
    assert.equal(
      verifiedOrder({
        ...session,
        metadata: { ...session.metadata, product: bundle },
      }),
      null,
    );
    for (let i = 0; i < 2; i++)
      assert.equal(
        (await event("checkout.session.completed", session)).status,
        204,
      );
    assert.equal(rows.get(key).product_slug, slug);
    assert.equal(messages.length, before + 1);
    const token = messages.at(-1).text.match(/#([a-f0-9]{64})/)[1];
    const read = (t) =>
      download(request(new URLSearchParams({ sessionId: key, token: t })));
    assert.equal((await read("wrong")).status, 404);
    assert.equal(
      (
        await (
          await order(request(JSON.stringify({ sessionId: key, token })))
        ).json()
      ).state,
      "ready",
    );
    assert.ok(
      Buffer.from(await (await read(token)).arrayBuffer()).equals(
        asset(slug + ".zip"),
      ),
    );
    corrupt = true;
    assert.equal((await read(token)).status, 503);
    corrupt = false;
    checkoutProof = {
      value: res.headers.get("set-cookie").split(";")[0].split("=")[1],
    };
    assert.equal((await read("")).status, 200);
    checkoutProof = { value: "a".repeat(64) };
    assert.equal((await read("")).status, 404);
    checkoutProof = undefined;
    const row = rows.get(key),
      paid = row.paid_at;
    row.paid_at = new Date(0).toISOString();
    assert.equal((await read(token)).status, 404);
    row.paid_at = paid;
    await event("charge.refunded", {
      metadata: session.metadata,
      payment_intent: session.payment_intent.id,
      refunded: true,
    });
    assert.equal((await read(token)).status, 404);
  });
}

test("block production, live keys, public storage and corrupt files before checkout", async () => {
  const slug = "rfq-supplier-comparison";
  env.VERCEL_ENV = "production";
  assert.equal((await start(slug)).status, 403);
  delete env.VERCEL_ENV;
  env.KK_STORE_ORIGIN = "https://kk-procurement-solutions.com";
  assert.equal(load("src/store/server").checkoutEnabled(), false);
  env.KK_STORE_ORIGIN = origin;
  const key = env.KK_STORE_STRIPE_TEST_KEY;
  env.KK_STORE_STRIPE_TEST_KEY = "rk_live_fixture";
  assert.equal((await start(slug)).status, 403);
  env.KK_STORE_STRIPE_TEST_KEY = key;
  const count = sessions.size;
  publicBucket = true;
  assert.ok((await start(slug)).status >= 500);
  publicBucket = false;
  corrupt = true;
  assert.ok((await start(slug)).status >= 500);
  corrupt = false;
  assert.equal(sessions.size, count);
});
