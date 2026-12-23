import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { intakeFields, missingSubmissionFields, readIntake } from "../src/procurement/intake.ts";

const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const unverified = "00000000-0000-4000-8000-000000000003";

test("portal migrations isolate tenants and permit only validated draft writes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  // Reproduce the Supabase roles and JWT helpers consumed by this migration.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema storage;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
    );
    create table storage.objects (bucket_id text, name text primary key);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon, authenticated;
    grant select, insert, delete, update on storage.objects to anon, authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email_confirmed_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as
      $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values ('${first}', now()), ('${second}', now()), ('${unverified}', null);
  `);

  const migration = new URL("../supabase/migrations/20261204230404_tenant_onboarding_and_drafts.sql", import.meta.url);
  await db.exec(await readFile(migration, "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261207165020_submit_sourcing_request.sql", import.meta.url), "utf8"));

  await db.exec(await readFile(new URL("../supabase/migrations/20261207181514_private_sourcing_attachments.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261207210223_sourcing_test_checkout.sql", import.meta.url), "utf8"));
  const { rows: [bucket] } = await db.query("select public, file_size_limit, allowed_mime_types from storage.buckets");
  assert.deepEqual(bucket, { public: false, file_size_limit: 4194304, allowed_mime_types: ["application/pdf"] });

  async function asUser(id, anonymous = false) {
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, false)", [
      JSON.stringify({ sub: id, is_anonymous: anonymous }),
    ]);
  }

  const createOrganization = (owner) => db.query(
    "insert into organizations (owner_id, name) values ($1, 'Example Company') returning id",
    [owner],
  );
  const createDraft = (org, creator, details) => db.query(
    "insert into procurement_requests (organization_id, created_by, details) values ($1, $2, $3) returning id",
    [org, creator, details],
  );

  await db.exec("set role anon");
  await assert.rejects(db.query("select id from organizations"), { code: "42501" });
  await assert.rejects(db.query("select id from procurement_requests"), { code: "42501" });

  await asUser(unverified);
  await assert.rejects(createOrganization(unverified), { code: "42501" });

  await asUser(first);
  await assert.rejects(createOrganization(second), { code: "42501" });
  const { rows: [{ id: firstOrg }] } = await createOrganization(first);
  assert.deepEqual((await db.query("select organization_id, role from organization_members")).rows, [
    { organization_id: firstOrg, role: "owner" },
  ]);
  await assert.rejects(createOrganization(first), { code: "23505" });
  assert.equal(new Set(intakeFields.map(({ name }) => name)).size, intakeFields.length);
  const details = Object.fromEntries(intakeFields.filter(f=>!f.name.startsWith("supplier_")).map(({ name, maxLength }) => [name, "x".repeat(maxLength)]));
  const { rows: [{ id: draft }] } = await createDraft(firstOrg, first, details);
  await assert.rejects(createDraft(firstOrg, first, { unknown: "value" }), { code: "23514" });
  await assert.rejects(createDraft(firstOrg, first, { product_name: { invalid: true } }), { code: "23514" });
  await assert.rejects(createDraft(firstOrg, first, { product_name: "x".repeat(161) }), { code: "23514" });

  await asUser(second);
  const { rows: [{ id: secondOrg }] } = await createOrganization(second);
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/20261220160000_savings_assessment.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261220170000_savings_test_delivery.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261220180000_savings_test_events.sql", import.meta.url), "utf8"));
  await db.exec("set role service_role");
  const insertSavings = (price) => db.query(
    "insert into savings_assessments (organization_id,created_by,brief,price_cents) values ($1,$2,'{}',$3)",
    [firstOrg, first, price],
  );
  await assert.rejects(insertSavings(19900), { code: "23514" });
  await insertSavings(29900);
  await assert.rejects(insertSavings(29900), { code: "23505" });
  await db.exec("insert into savings_test_orders (assessment_id, session_id) select id, 'cs_test_fixture' from savings_assessments");
  const receipt = () => db.exec("insert into savings_test_events(event_id,assessment_id,event_type,observed_status,refunded_cents) select 'evt_1',assessment_id,'charge.refunded','partial',5000 from savings_test_orders");
  await receipt();
  await assert.rejects(receipt(), { code: "23505" });
  await assert.rejects(db.exec("update savings_test_events set refunded_cents=1"), {code:"42501"});
  const assessments = () => db.query("select price_cents from savings_assessments");
  await asUser(first);
  assert.deepEqual((await assessments()).rows, [{ price_cents: 29900 }]);
  await assert.rejects(db.query("select * from savings_test_events"), { code: "42501" });
  await assert.rejects(db.query("select report from savings_test_orders"), { code: "42501" });
  await assert.rejects(db.query("update savings_assessments set status='submitted'"), { code: "42501" });
  await db.exec("set role anon");
  await assert.rejects(assessments(), { code: "42501" });
  await asUser(second);
  assert.deepEqual((await assessments()).rows, []);
  assert.deepEqual((await db.query("select id from organizations")).rows, [{ id: secondOrg }]);
  assert.deepEqual((await db.query("select organization_id from organization_members")).rows, [
    { organization_id: secondOrg },
  ]);
  assert.deepEqual((await db.query("select id from procurement_requests where id = $1", [draft])).rows, []);
  assert.equal((await db.query("update procurement_requests set details = '{}' where id = $1", [draft])).affectedRows, 0);
  await assert.rejects(createDraft(firstOrg, second, {}), { code: "42501" });
  await assert.rejects(createDraft(secondOrg, first, {}), { code: "42501" });
  await assert.rejects(db.query(
    "insert into organization_members (organization_id, user_id, role) values ($1, $2, 'owner')",
    [firstOrg, second],
  ), { code: "42501" });

  await asUser(first, true);
  assert.deepEqual((await db.query("select id from organizations")).rows, []);
  await assert.rejects(createDraft(firstOrg, first, {}), { code: "42501" });

  await asUser(first);
  const result = await db.query(
    "update procurement_requests set details = $1 where id = $2 returning status, details",
    [{ product_name: "Edited draft" }, draft],
  );
  assert.deepEqual(result.rows, [{ status: "draft", details: { product_name: "Edited draft" } }]);
  await assert.rejects(db.query("update procurement_requests set organization_id = $1 where id = $2", [secondOrg, draft]), { code: "42501" });
  await assert.rejects(db.query("update procurement_requests set status = 'submitted' where id = $1", [draft]), { code: "42501" });

  const submit = (org, request, reviewedAt, attested) => db.query(
    "select submit_sourcing_request($1, $2, $3::timestamptz, $4) as project_id",
    [org, request, reviewedAt, attested],
  );
  const revision = async (request) => (await db.query(
    "select updated_at::text as revision from procurement_requests where id = $1", [request],
  )).rows[0].revision;

  await assert.rejects(submit(firstOrg, draft, await revision(draft), true), { code: "22023" });
  const ready = { product_name: "Enclosure", product_description: "Aluminum housing", annual_volume: "100", delivery_location: "Chicago" };
  await db.query("update procurement_requests set details = $1 where id = $2", [ready, draft]);
  const file = `${firstOrg}/${draft}/${first}__drawing.pdf`;
  const insertAttachment = (path) => db.query("insert into storage.objects values ('sourcing-attachments', $1)", [path]);
  await insertAttachment(file);
  const removable = `${firstOrg}/${draft}/${second}__remove.pdf`;
  await insertAttachment(removable);
  assert.equal((await db.query("delete from storage.objects where name = $1", [removable])).affectedRows, 1);
  await assert.rejects(insertAttachment(`${firstOrg}/${draft}/unscoped.pdf`), { code: "42501" });

  const reviewedAt = await revision(draft);
  await assert.rejects(submit(firstOrg, draft, "2020-01-01T00:00:00Z", true), { code: "40001" });
  await assert.rejects(submit(firstOrg, draft, reviewedAt, false), { code: "22023" });
  assert.deepEqual((await db.query("select id from procurement_projects")).rows, []);

  await asUser(second);
  await assert.rejects(submit(firstOrg, draft, reviewedAt, true), { code: "42501" });
  await assert.rejects(submit(secondOrg, draft, reviewedAt, true), { code: "42501" });
  assert.deepEqual((await db.query("select name from storage.objects")).rows, []);
  assert.equal((await db.query("delete from storage.objects where name = $1", [file])).affectedRows, 0);
  await assert.rejects(insertAttachment(`${firstOrg}/${draft}/${second}__foreign.pdf`), { code: "42501" });
  await assert.rejects(insertAttachment(`${secondOrg}/${draft}/${second}__mismatched.pdf`), { code: "42501" });
  await asUser(first, true);
  await assert.rejects(submit(firstOrg, draft, reviewedAt, true), { code: "42501" });
  await asUser(first);
  await assert.rejects(db.query(
    "insert into procurement_projects (organization_id, request_id) values ($1, $2)", [firstOrg, draft],
  ), { code: "42501" });

  const { rows: [{ project_id: projectId }] } = await submit(firstOrg, draft, reviewedAt, true);
  assert.deepEqual((await submit(firstOrg, draft, reviewedAt, true)).rows, [{ project_id: projectId }]);
  assert.deepEqual((await db.query("select id, status from procurement_projects")).rows, [
    { id: projectId, status: "intake_review" },
  ]);
  assert.deepEqual((await db.query("select status from procurement_requests where id = $1", [draft])).rows, [
    { status: "submitted" },
  ]);
  assert.equal((await db.query("update procurement_requests set details = '{}' where id = $1", [draft])).affectedRows, 0);
  assert.deepEqual((await db.query("select name from storage.objects")).rows, [{ name: file }]);
  assert.equal((await db.query("delete from storage.objects where name = $1", [file])).affectedRows, 0);
  await assert.rejects(insertAttachment(`${firstOrg}/${draft}/${second}__late.pdf`), { code: "42501" });

  await db.exec("reset role");
  await assert.rejects(db.query(
    "insert into procurement_report_orders (organization_id, project_id, approved_scope) values ($1, $2, 'Synthetic approved scope')",
    [secondOrg, projectId],
  ), { code: "23503" });

  await asUser(first);
  assert.deepEqual((await db.query("select id from procurement_report_orders")).rows, []);
  await assert.rejects(db.query(
    "insert into procurement_report_orders (organization_id, project_id, approved_scope) values ($1, $2, 'Synthetic approved scope')",
    [firstOrg, projectId],
  ), { code: "42501" });

  await db.exec("reset role");
  // Exercise the queue against the same submitted fixture, then restore it for fulfillment tests.
  await db.exec("begin");
  await db.exec(await readFile(new URL("../supabase/migrations/20261210151910_report_fulfillment.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210162334_staff_report_fulfillment.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210164056_paid_order_research_drafts.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210175853_procurement_workflows.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210184153_supplier_evidence_library.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210193525_procurement_rfq_tracking.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261211150611_sandbox_report_refund.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261211152104_live_report_checkout.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261212120000_intake_review.sql", import.meta.url), "utf8"));
  const paymentWindow = await readFile(new URL("../supabase/migrations/20261214120000_payment_window.sql", import.meta.url), "utf8");
  await db.exec(paymentWindow);
  const decide = async (revision, kind, body, actor = second) =>
    (await db.query("select record_intake_decision($1,$2,$3,$4,$5) ok", [projectId,revision,kind,body,actor])).rows[0].ok;
  await db.exec("set role service_role");
  assert.equal((await db.query("select * from staff_intake_queue")).rows.length, 1);
  assert.equal(await decide(0,"approve","short"),false);
  assert.equal(await decide(0,"question","What is the MOQ?"),true);
  assert.equal(await decide(1,"approve","Scope with unanswered question"),false);
  assert.equal(await decide(1,"reply","Wrong workspace"),false);
  await asUser(second);
  assert.equal((await db.query("select body from intake_messages")).rows.length,0);
  await asUser(first);
  assert.equal((await db.query("select body from intake_messages")).rows[0].body,"What is the MOQ?");
  await db.exec("set role service_role");
  assert.equal(await decide(1,"reply","1000 units",first),true);
  assert.equal(await decide(1,"approve","Stale approval"),false);
  assert.equal(await decide(2,"approve","1000 custom caps"),true);
  assert.equal(await decide(2,"approve","Duplicate approval"),false);
  assert.equal(await decide(3,"question","Late question"),false);
  assert.deepEqual((await db.query("select approved_scope,has_session from staff_intake_queue")).rows,[{approved_scope:"1000 custom caps",has_session:false}]);
  await asUser(first);
  assert.deepEqual((await db.query("select amount_cents,paid_at from procurement_report_orders")).rows,[{amount_cents:19900,paid_at:null}]);
  assert.equal((await db.query("select checkout_until = approved_at + interval '168 hours' ok from procurement_report_orders")).rows[0].ok, true);
  await db.exec("rollback");
  await db.exec(await readFile(new URL("../supabase/migrations/20261212120000_intake_review.sql", import.meta.url), "utf8"));
  await asUser(first);
  await assert.rejects(decide(0,"approve","Buyer approval"), {code:"42501"});
  await assert.rejects(db.query("select * from staff_intake_queue"), {code:"42501"});
  await assert.rejects(db.query("select actor from intake_messages"), {code:"42501"});
  await db.exec("reset role");
  const { rows: [{ id: orderId }] } = await db.query(
    "insert into procurement_report_orders (organization_id, project_id, approved_scope) values ($1, $2, 'Synthetic approved scope') returning id",
    [firstOrg, projectId],
  );
  await db.exec("update procurement_report_orders set approved_at = now() - interval '2 days'");
  await db.exec(paymentWindow);
  const window = async () => (await db.query(
    "select checkout_until::text deadline, approved_at::text approval, checkout_until = approved_at + interval '20 hours' legacy from procurement_report_orders"
  )).rows[0];
  const before = await window();
  assert.equal(before.legacy, true);
  const renew = async (deadline, prior = null) => (await db.query(
    "select reopen_report_window($1,$2,$3,$4) ok", [orderId,deadline,prior,second]
  )).rows[0].ok;
  await asUser(first);
  await assert.rejects(renew(before.deadline), { code: "42501" });
  await assert.rejects(db.query("select * from report_window_reviews"), { code: "42501" });
  await asUser(second);
  assert.equal((await db.query("select checkout_until from procurement_report_orders")).rows.length, 0);
  await db.exec("set role service_role");
  assert.equal(await renew(before.deadline, "cs_test_wrong"), false);
  assert.equal(await renew(before.deadline), true);
  assert.equal(await renew(before.deadline), false);
  const after = await window();
  assert.equal(after.approval, before.approval);
  assert.equal(await renew(after.deadline), false);
  assert.deepEqual((await db.query("select reviewer, next_deadline = reviewed_at + interval '168 hours' ok from report_window_reviews")).rows, [{reviewer: second, ok: true}]);
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/20261210151910_report_fulfillment.sql", import.meta.url), "utf8"));
  await assert.rejects(db.query(
    "update procurement_report_orders set fulfillment_status = 'delivered', report_text = 'Unpaid report', report_delivered_at = now() where id = $1",
    [orderId],
  ), { code: "23514" });
  await asUser(first);
  assert.deepEqual((await db.query("select id, amount_cents, paid_at from procurement_report_orders")).rows, [
    { id: orderId, amount_cents: 19900, paid_at: null },
  ]);
  await assert.rejects(db.query("update procurement_report_orders set paid_at = now()"), { code: "42501" });

  await db.exec("set role service_role");
  await assert.rejects(db.query("update procurement_report_orders set stripe_session_id = 'cs_live_fixture' where id = $1", [orderId]), { code: "23514" });
  await db.query("update procurement_report_orders set stripe_session_id = 'cs_test_fixture' where id = $1", [orderId]);
  assert.equal((await db.query(
    "update procurement_report_orders set paid_at = now(), stripe_event_id = 'evt_fixture' where id = $1 and paid_at is null", [orderId],
  )).affectedRows, 1);
  assert.equal((await db.query(
    "update procurement_report_orders set paid_at = now(), stripe_event_id = 'evt_fixture' where id = $1 and paid_at is null", [orderId],
  )).affectedRows, 0);

  await db.exec("reset role; update procurement_report_orders set checkout_until = now() - interval '1 hour'; set role service_role");
  assert.equal(await renew((await window()).deadline, "cs_test_fixture"), false);
  await asUser(first);
  assert.deepEqual((await db.query("select fulfillment_status, report_text from procurement_report_orders")).rows, [
    { fulfillment_status: "queued", report_text: null },
  ]);
  await assert.rejects(db.query("update procurement_report_orders set fulfillment_status = 'in_progress'"), { code: "42501" });

  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/20261210162334_staff_report_fulfillment.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210164056_paid_order_research_drafts.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210175853_procurement_workflows.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261210184153_supplier_evidence_library.sql", import.meta.url), "utf8"));
  await asUser(first);
  await assert.rejects(db.query("select supplier_name from procurement_supplier_evidence"), { code: "42501" });
  await db.exec("set role service_role");
  const { rows: matches } = await db.query(
    "select supplier_name from procurement_supplier_evidence where search_document @@ plainto_tsquery('simple', $1)",
    ["golf cap Vietnam"],
  );
  assert.deepEqual(matches.map(({ supplier_name }) => supplier_name).sort(), ["Cap-Promo", "Huayi Hats Vietnam"]);
  const { rows: noMatches } = await db.query(
    "select supplier_name from procurement_supplier_evidence where search_document @@ plainto_tsquery('simple', $1)",
    ["industrial pumps"],
  );
  assert.deepEqual(noMatches, []);

  await db.exec("set role service_role");
  await assert.rejects(db.query("update procurement_report_orders set research_workflow = '{}'"), { code: "23514" });
  assert.equal((await db.query("select order_id from paid_order_research_inputs where order_id = $1", [orderId])).rows.length, 1);
  await assert.rejects(db.query("update procurement_report_orders set research_draft = 'Draft before starting'"), { code: "23514" });
  await assert.rejects(db.query("update procurement_report_orders set approved_scope = 'Unauthorized scope change'"), { code: "42501" });
  await db.exec("reset role");
  const apply = async (connection, name) => {
    const sql = await readFile(new URL("../supabase/migrations/"+name+".sql",import.meta.url),"utf8");
    await connection.exec(sql);
  };
  for (const name of ["20261211150611_sandbox_report_refund","20261211152104_live_report_checkout"]) await apply(db,name);
  await db.exec("alter table auth.users add column email text, add column deleted_at timestamptz");
  await apply(db,"20261212170000_portal_login");

  // Exercise the same four migrations twice, starting with a populated pre-pilot snapshot.
  const pilot = ["20261216180000_intake_email","20261216190000_supplier_preferences","20261216210000_manual_pdf","20261217090000_paid_report_specs"];
  const ordersBefore = async connection => (await connection.query(
    "select id, approved_scope, paid_at, stripe_event_id, checkout_until, fulfillment_status from procurement_report_orders order by id"
  )).rows;
  const original = await ordersBefore(db);
  assert.ok(original.some(o=>o.paid_at));
  const snapshot = await db.dumpDataDir();
  const restored = new PGlite({loadDataDir:snapshot});
  try {
    for (const connection of [db,restored]) {
      assert.deepEqual(await ordersBefore(connection),original);
      assert.equal((await connection.query("select to_regclass('public.paid_report_specs') obj")).rows[0].obj,null);
      for (const name of pilot) await apply(connection,name);
      assert.deepEqual(await ordersBefore(connection),original);
      assert.deepEqual((await connection.query("select * from intake_email_queue")).rows,[]);
      assert.deepEqual((await connection.query("select * from procurement_private.manual_pdfs")).rows,[]);
      await connection.exec("set role authenticated");
      await assert.rejects(connection.query("select * from paid_report_specs"),{code:"42501"});
      await connection.exec("set role service_role");
      assert.equal((await connection.query("select * from paid_report_specs where order_id=$1",[orderId])).rows.length,1);
      await connection.exec("reset role");
    }
  } finally {
    await restored.close();
  }
  await db.exec("begin; set role service_role");
  const rpc = async (expr, values) => (await db.query("select "+expr+" result",values)).rows[0].result;
  const pdf = Buffer.from("%PDF-1.7\n"+"A".repeat(120)+"\n%%EOF").toString("base64");
  const stage = () => rpc("stage_manual_pdf($1,$2,$3)",[orderId,second,pdf]);
  assert.equal(await stage(), null);
  await db.query("update procurement_report_orders set fulfillment_status='in_progress' where id=$1",[orderId]);
  const old = await stage(), current = await stage();
  assert.ok(current && current !== old);
  const preview = await rpc("preview_manual_pdf($1,$2)",[orderId,current]);
  const release = (rev,hash) => rpc("approve_manual_pdf($1,$2,$3,$4)",[orderId,rev,hash,second]);
  assert.equal(await release(old,preview.digest),false);
  assert.equal(await release(current,"0".repeat(64)),false);
  const download = () => rpc("owner_manual_pdf($1)",[orderId]);
  await asUser(first);
  assert.equal(await download(),null);
  await db.exec("set role service_role");
  assert.equal(await release(current,preview.digest),true);
  assert.equal(await release(current,preview.digest),false);
  assert.equal(await stage(),null);
  await asUser(second);
  assert.equal(await download(),null);
  await asUser(first);
  await asUser(first,true);
  assert.equal(await download(),null);
  await asUser(first);
  assert.equal((await download()).replace(/\s/g,""),pdf);
  for (const [status, amount, allowed] of [["partial",1000,true],["pending",1000,false],["succeeded",19900,false]]) {
    await db.exec("set role service_role");
    await db.query("update procurement_report_orders set manual_refund_status=$1,manual_refund_cents=$2,manual_refund_event_created=12 where id=$3",[status,amount,orderId]);
    await asUser(first);
    assert.equal(Boolean(await download()),allowed);
  }
  await db.exec("rollback; set role service_role");
  await db.query("update procurement_report_orders set fulfillment_status = 'in_progress', research_draft = 'Internal research draft', research_workflow = $2 where id = $1", [orderId, JSON.stringify({ runId: "fixture" })]);
  await assert.rejects(db.query(
    "update procurement_report_orders set fulfillment_status = 'delivered', report_delivered_at = now() where id = $1",
    [orderId],
  ), { code: "23514" });
  await db.query(
    "update procurement_report_orders set fulfillment_status = 'delivered', report_text = $1, report_delivered_at = now(), research_draft = null, research_workflow = $3 where id = $2",
    ["Reviewed synthetic report", orderId, JSON.stringify({ runId: "fixture", quality: { status: "approved" } })],
  );
  await asUser(first);
  await assert.rejects(db.query("select research_draft, research_workflow from procurement_report_orders"), { code: "42501" });
  await assert.rejects(db.query("select order_id from paid_order_research_inputs"), { code: "42501" });
  assert.deepEqual((await db.query("select fulfillment_status, report_text from procurement_report_orders")).rows, [
    { fulfillment_status: "delivered", report_text: "Reviewed synthetic report" },
  ]);

  await asUser(second);
  assert.deepEqual((await db.query("select report_text from procurement_report_orders")).rows, []);
  assert.deepEqual((await db.query("select id from procurement_projects")).rows, []);
  assert.deepEqual((await db.query("select id from procurement_report_orders")).rows, []);
  await db.exec("set role anon");
  await assert.rejects(submit(firstOrg, draft, reviewedAt, true), { code: "42501" });

});

test("draft intake accepts blanks and trims input while rejecting malformed fields", () => {
  const form = new FormData();
  for (const { name } of intakeFields) form.set(name, "");
  form.set("product_name", "  Sample enclosure   ");
  form.set("status", "submitted");

  assert.equal(readIntake(form).product_name, "Sample enclosure");
  assert.equal(readIntake(form).status, undefined);
  form.set("product_name", "x".repeat(161));
  assert.equal(readIntake(form), null);
  form.delete("product_name");
  assert.equal(readIntake(form), null);
});

test("review identifies the missing sourcing prerequisites", () => {
  assert.deepEqual(missingSubmissionFields({ product_name: "Housing", annual_volume: " " }).map(({ name }) => name), [
    "product_description", "annual_volume", "delivery_location",
  ]);
});
