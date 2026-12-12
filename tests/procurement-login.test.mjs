import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { normalizeUsername, passwordIssue } from "../src/procurement/login.ts";

test("username canonicalization and password confirmation preserve credential boundaries", () => {
  assert.equal(normalizeUsername("  Acme_09 "), "acme_09");
  for (const value of ["1test", "a@b.com", "xy", "a b", "a".repeat(31)])
    assert.equal(normalizeUsername(value), null);
  const sample = "nonsecret fixture";
  assert.equal(passwordIssue(sample, sample), null);
  assert.ok(passwordIssue(sample, sample + " "));
  assert.ok(passwordIssue("short", "short"));
  assert.ok(passwordIssue("🍵".repeat(19), "🍵".repeat(19)));
});

test("aliases remain private, unique and share throttling with the verified email", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const id = "00000000-0000-4000-8000-000000000001";
  const other = "00000000-0000-4000-8000-000000000002";
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create schema auth;create schema procurement_private;
  create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz);
  create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
  insert into auth.users values ('${id}','buyer@example.test',now(),null),('${other}','other@example.test',null,null);`);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20261212170000_portal_login.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const resolve = async (input) =>
    (await db.query("select portal_password_email($1) as address", [input]))
      .rows[0].address;
  await db.exec("set role service_role");
  await db.query(
    "insert into portal_usernames(user_id,username) values ($1,'acme')",
    [id],
  );
  await assert.rejects(
    db.query(
      "insert into portal_usernames(user_id,username) values ($1,'acme')",
      [other],
    ),
    { code: "23505" },
  );
  assert.equal(await resolve("other@example.test"), null);
  assert.equal(await resolve("missing"), null);
  for (let i = 0; i < 10; i++)
    assert.equal(
      await resolve(i % 2 ? "ACME" : "Buyer@example.test"),
      "buyer@example.test",
    );
  assert.equal(await resolve("acme"), null);
  await db.exec(
    "reset role;update procurement_private.password_attempts set started_at=now()-interval '6 minutes';set role service_role",
  );
  assert.equal(await resolve("acme"), "buyer@example.test");
  await db.exec(`set role authenticated;set app.uid='${id}'`);
  assert.deepEqual(
    (await db.query("select username from portal_usernames")).rows,
    [{ username: "acme" }],
  );
  await db.exec(`set app.uid='${other}'`);
  assert.equal(
    (await db.query("select username from portal_usernames")).rows.length,
    0,
  );
  await assert.rejects(resolve("acme"), { code: "42501" });
  await assert.rejects(
    db.exec("update portal_usernames set username='other'"),
    { code: "42501" },
  );
  await db.exec("set role anon");
  await assert.rejects(resolve("acme"), { code: "42501" });
  await assert.rejects(db.query("select username from portal_usernames"), {
    code: "42501",
  });
});
