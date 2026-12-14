import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("private live ledger coexists with sandbox and enforces mode, price, access and revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role service_role bypassrls; create role anon; create role authenticated;");
    for (const suffix of ["", "-live"]) {
      await db.exec(readFileSync(new URL(`../supabase/schema/digital-product-store${suffix}.sql`, import.meta.url), "utf8"));
    }
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      for (const name of ["orders", "revocations", "order_status"]) {
        await assert.rejects(db.query("select * from digital_product_live_" + name), { code: "42501" });
      }
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    const insert = (mode, amount, slug = "rfq-supplier-comparison") => db.query(
      `insert into digital_product_live_orders
       (session_id,payment_intent_id,product_slug,amount_cents,currency,source,buyer_email,license_version,product_release,checkout_hash)
       values ($1,'pi_fixture',$2,$3,'usd','store','buyer@example.org','fixture','1.0.0',repeat('a',64))`,
      ["cs_" + mode + "_1234567890123456", slug, amount]);
    await assert.rejects(insert("test", 5900), { code: "23514" });
    await assert.rejects(insert("live", 3900), { code: "23514" });
    await assert.rejects(insert("live", 5900, "complete-procurement-toolkit"), { code: "23514" });
    await db.exec("insert into digital_product_live_revocations(payment_intent_id) values ('pi_fixture')");
    await insert("live", 5900);
    await assert.rejects(insert("live", 5900), { code: "23505" });
    const { rows } = await db.query("select revoked_at from digital_product_live_order_status");
    assert.equal(rows.length, 1);
    assert.ok(rows[0].revoked_at);
    assert.equal((await db.query("select * from digital_product_order_status")).rows.length, 0);
  } finally {
    await db.close();
  }
});
