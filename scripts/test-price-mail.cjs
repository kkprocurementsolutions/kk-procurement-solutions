const { PGlite } = require("@electric-sql/pglite"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const db = new PGlite();
  const sql = fs
    .readFileSync("supabase/price-mail-sandbox.sql", "utf8")
    .split("select cron.schedule")[0]
    .replace(/^create extension.*$/gm, "");
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema vault;create schema extensions;create table vault.decrypted_secrets(name text,decrypted_secret text);
create table public.kk_price_test(id uuid primary key default gen_random_uuid(),paid_at timestamptz,approved_at timestamptz,session_id text,report jsonb,published_at timestamptz,refunded int default 0);
create type extensions.http_response as(status int,content text);
create type extensions.http_request as(method text,uri text,headers text[],content_type text,content text);
create function extensions.http_header(text,text) returns text language sql as 'select $1||$2';
create table deliveries(headers text[],payload jsonb);
create function extensions.http(req extensions.http_request) returns extensions.http_response language plpgsql as $mock$
begin
 insert into public.deliveries values(req.headers,req.content::jsonb);
 if (select count(*) from public.deliveries)=1 then return (503,'{}')::extensions.http_response;end if;
 return (200,'{"id":"mock-id"}')::extensions.http_response;
end $mock$;` + sql,
  );
  const query = async (q) => (await db.query(q)).rows;
  const dispatch = async () =>
    (await query("select kk_price_mail.dispatch() as result"))[0].result;
  await db.exec(
    "insert into kk_price_test(approved_at,session_id) values(now(),'cs_test_fixture');update kk_price_test set paid_at=now();update kk_price_test set paid_at=now()",
  );
  assert.equal(await dispatch(), "unconfigured");
  await db.exec(
    "insert into vault.decrypted_secrets values('KK_PRICE_RESEND_SANDBOX_KEY','re_mock')",
  );
  assert.equal(await dispatch(), "retry");
  assert.equal(await dispatch(), "accepted");
  await db.exec(
    "update kk_price_test set published_at=now(),report='{}';update kk_price_test set refunded=4900;update kk_price_test set refunded=4900",
  );
  assert.equal(await dispatch(), "accepted");
  assert.equal(await dispatch(), "accepted");
  await db.exec("update kk_price_test set refunded=14900");
  assert.equal(await dispatch(), "accepted");
  assert.equal(await dispatch(), "empty");
  let sends = await query("select * from deliveries");
  assert.equal(sends.length, 5);
  assert.deepEqual(sends[0], sends[1]);
  assert.equal(new Set(sends.map((x) => x.headers[1])).size, 4);
  for (const [i, { payload }] of sends.entries()) {
    assert.deepEqual(payload.to, ["delivered@resend.dev"]);
    assert.equal(payload.html.includes("https://"), i === 2);
    assert(!payload.attachments);
  }
  assert.match(sends[3].payload.text, /49.00/);
  assert.match(sends[4].payload.text, /disabled/);
  console.log(
    "Passed unconfigured, retry, idempotency, payment, ready, partial and full, no attachments, recipient guard",
  );
  await db.close();
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
