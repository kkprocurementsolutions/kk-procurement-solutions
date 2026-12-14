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
          assert.ok(key.startsWith("1.0.1/"));
          return {
            data: new Blob([corrupt ? "wrong" : asset(path.basename(key))]),
          };
        },
      };
    },
  },
  from(table) {
    assert.equal(table.startsWith("digital_product_live_"), env.VERCEL_ENV === "production");
    let id, change;
    return {
      async upsert(data) {
        if (table.endsWith("_revocations")) {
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
          const id = (env.VERCEL_ENV === "production" ? "cs_live_" : "cs_test_") + crypto.randomBytes(12).toString("hex");
          key = id;
          const price = params.line_items[0].price_data;
          sessions.set(id, {
            id,
            metadata: params.metadata,
            customer_details: { email: params.customer_email ?? "test@example.org" },
            success_url: params.success_url,
            payment_intent: { id: "pi_" + id, latest_charge: {} },
            livemode: id.startsWith("cs_live_"),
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
    secret: env.KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET ?? env.KK_STORE_STRIPE_WEBHOOK_SECRET,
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

test("private HTTPS staging requires opt-in, test recipient and exact preview host", () => {
  const { checkoutEnabled } = load("src/store/server");
  const host = "a".repeat(32) + "--3000--preview.chatgpt.site";
  try {
    env.KK_STORE_ORIGIN = "https://" + host;
    assert.equal(checkoutEnabled(), false);
    env.KK_STORE_PRIVATE_PREVIEW = "true";
    assert.equal(checkoutEnabled(), false);
    env.KK_STORE_TEST_BUYER = "test@example.org";
    assert.equal(checkoutEnabled(), true);
    for (const url of ["http://" + host, "https://" + host + ".example.org", "https://kk-procurement-solutions.com"]) {
      env.KK_STORE_ORIGIN = url;
      assert.equal(checkoutEnabled(), false);
    }
    env.KK_STORE_ORIGIN = "https://" + host;
    env.VERCEL_ENV = "production";
    assert.equal(checkoutEnabled(), false);
  } finally {
    env.KK_STORE_ORIGIN = origin;
    delete env.VERCEL_ENV;
    delete env.KK_STORE_PRIVATE_PREVIEW;
    delete env.KK_STORE_TEST_BUYER;
  }
});

test("staging binds fulfillment to its own buyer and return URL", async () => {
  const target = "https://" + "b".repeat(32) + "--3000--preview.chatgpt.site";
  const buyer = "owner@example.org";
  const before = messages.length;
  Object.assign(env, {
    KK_STORE_ORIGIN: target,
    KK_STORE_PRIVATE_PREVIEW: "true",
    KK_STORE_TEST_BUYER: buyer,
  });
  try {
    const result = await checkout(new Request(target, {
      method: "POST", headers: { origin: target },
      body: JSON.stringify({ slug: "procurement-savings-tracker", termsVersion }),
    }));
    assert.equal(result.status, 200);
    assert.match(result.headers.get("set-cookie"), /Secure/);
    const session = sessions.get(key);
    assert.equal(session.customer_details.email, buyer);
    const success = session.success_url;
    session.customer_details.email = "other@example.org";
    await event("checkout.session.completed", session);
    session.customer_details.email = buyer;
    session.success_url = "https://example.org/";
    await event("checkout.session.completed", session);
    assert.equal(rows.has(key), false);
    assert.equal(messages.length, before);
    session.success_url = success;
    await event("checkout.session.completed", session);
    assert.equal(messages.length, before + 1);
    assert.equal(messages.at(-1).to, buyer);
    assert.ok(messages.at(-1).text.includes(target + "/products/order?"));
  } finally {
    env.KK_STORE_ORIGIN = origin;
    delete env.KK_STORE_PRIVATE_PREVIEW;
    delete env.KK_STORE_TEST_BUYER;
  }
});

test("production checkout requires explicit activation and pause preserves paid orders", async () => {
  const original = { ...env };
  const target = "https://kk-procurement-solutions.com";
  const post = (body) => new Request(target, { method: "POST", headers: { origin: target }, body });
  const buy = (slug) => checkout(post(JSON.stringify({ slug, termsVersion })));
  const slug = "rfq-supplier-comparison";
  try {
    Object.assign(env, {
      VERCEL_ENV: "production", VERCEL: "1", KK_STORE_ORIGIN: target,
      KK_STORE_STRIPE_LIVE_KEY: "rk_live_fixture",
      KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET: "whsec_" + crypto.randomBytes(32).toString("hex"),
      KK_STORE_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co",
      KK_STORE_SUPABASE_SECRET: "sb_secret_fixture",
      KK_STORE_RESEND_API_KEY: "re_fixture",
    });
    delete env.KK_STORE_STRIPE_TEST_KEY;
    const { storeConfig } = load("src/store/server");
    env.KK_PROCUREMENT_SUPABASE_SECRET_KEY = "sb_secret_shared_fixture";
    assert.equal(storeConfig().databaseSecret, "sb_secret_fixture");
    delete env.KK_STORE_SUPABASE_SECRET;
    env.NEXT_PUBLIC_SUPABASE_URL = "https://other.supabase.co";
    assert.equal(storeConfig(), null);
    env.NEXT_PUBLIC_SUPABASE_URL = env.KK_STORE_SUPABASE_URL + "/";
    assert.equal(storeConfig().databaseSecret, env.KK_PROCUREMENT_SUPABASE_SECRET_KEY);
    env.RESEND_API_KEY = "re_website_fixture";
    assert.equal(storeConfig().resendKey, "re_fixture");
    delete env.KK_STORE_RESEND_API_KEY;
    assert.equal(storeConfig().resendKey, env.RESEND_API_KEY);
    delete env.RESEND_API_KEY;
    assert.equal(storeConfig(), null);
    env.RESEND_API_KEY = "re_website_fixture";
    assert.equal((await buy(slug)).status, 403);
    env.KK_STORE_LIVE_CHECKOUT_ENABLED = "true";
    for (const [name, value] of Object.entries({
      KK_STRIPE_LIVE_SECRET_KEY: env.KK_STORE_STRIPE_LIVE_KEY,
      KK_STRIPE_LIVE_WEBHOOK_SECRET: env.KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET,
      VERCEL_ENV: "preview", KK_STORE_STRIPE_LIVE_KEY: "sk_live_fixture",
      KK_STORE_STRIPE_TEST_KEY: "sk_test_fixture", KK_STORE_ORIGIN: target + ".example.org",
      KK_STORE_SUPABASE_URL: "https://other.supabase.co", KK_STORE_LINK_SECRET: "",
      KK_STORE_STRIPE_LIVE_WEBHOOK_SECRET: "", KK_STORE_RESEND_API_KEY: "",
    })) {
      const saved = env[name];
      env[name] = value;
      assert.equal(load("src/store/server").checkoutEnabled(), false, name);
      env[name] = saved;
    }
    assert.equal((await start(slug)).status, 403);
    assert.equal((await buy(bundle)).status, 400);
    assert.equal((await event("checkout.session.completed", {})).status, 400);
    const report = {
      id: "cs_live_1234567890123456",
      metadata: { product: "kk_supplier_discovery" },
      amount_total: 19900,
    };
    const before = messages.length;
    assert.equal((await event("checkout.session.completed", report, true)).status, 204);
    assert.equal(rows.has(report.id), false);
    assert.equal(messages.length, before);
    const payload = JSON.stringify({ type: "checkout.session.completed", livemode: true, data: { object: report } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_report_fixture" });
    assert.equal((await webhook(new Request(target, {
      method: "POST", headers: { "stripe-signature": signature }, body: payload,
    }))).status, 400);
    for (const item of [slug, "procurement-savings-tracker", "advanced-landed-cost-calculator"]) {
      env.KK_STORE_LIVE_CHECKOUT_ENABLED = "true";
      const res = await buy(item);
      assert.equal(res.status, 200);
      assert.match(res.headers.get("set-cookie"), /Secure/);
      const session = sessions.get(key);
      env.KK_STORE_LIVE_CHECKOUT_ENABLED = "false";
      assert.equal((await buy(item)).status, 403);
      assert.equal((await event("checkout.session.completed", session, true)).status, 204);
      assert.equal(rows.get(key).product_slug, item);
      const email = messages.at(-1);
      assert.equal(email.replyTo, "contact@kk-procurement-solutions.com");
      assert.ok(email.text.includes(email.replyTo));
      assert.doesNotMatch(email.subject + email.text, /test order|test mode/i);
      const token = email.text.match(/#([a-f0-9]{64})/)[1];
      const read = () => download(post(new URLSearchParams({ sessionId: key, token })));
      const charge = { metadata: session.metadata, payment_intent: session.payment_intent.id, refunded: false };
      await event("charge.refunded", { ...charge, metadata: report.metadata, refunded: true }, true);
      assert.equal((await read()).status, 200);
      await event("charge.refunded", charge, true);
      assert.equal((await read()).status, 200);
      await event("charge.refunded", { ...charge, refunded: true }, true);
      assert.equal((await read()).status, 404);
    }
  } finally {
    for (const name of Object.keys(env)) delete env[name];
    Object.assign(env, original);
  }
});
