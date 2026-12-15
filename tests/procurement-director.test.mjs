import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { portalFixture } from "./portal-fixture.mjs";
import { assess, stage, updatePlan } from "../src/procurement/director.ts";
import { directorAdvice } from "../src/procurement/director-advice.ts";
import {
  runSourcingWorkflow,
  reportHasReviewedCitation,
} from "../src/procurement/sourcing-workflow.ts";

const buyer = crypto.randomUUID(),
  staff = crypto.randomUUID(),
  at = "2026-12-15T12:00:00Z";
const brief = {
  product_name: "Performance golf caps",
  product_description: "Six-panel embroidered cap",
  materials: "Moisture-wicking polyester",
  annual_volume: "40,000 caps",
  order_quantities: "10,000 caps per SKU",
  delivery_location: "Chicago, IL",
  target_pricing: "Private fixture",
};
const form = (data) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
};

test("Director advice sends only the approved synthetic synopsis and fails closed", async () => {
  const mock = async (_, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.input, brief.product_name);
    assert.equal(options.body.includes(brief.target_pricing), false);
    return Response.json({
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: "Check colorfastness." }],
        },
      ],
    });
  };
  assert.equal(
    await directorAdvice(brief.product_name, "fixture", "fixture", mock),
    "Check colorfastness.",
  );
  assert.equal(
    await directorAdvice("caps", "fixture", "fixture", async () =>
      Response.error(),
    ),
    null,
  );
  assert.equal(await directorAdvice("caps", "", "fixture", mock), null);
});

test("Golf cap sandbox from submitted brief through staff publication with stale and privacy checks", async (t) => {
  const db = await portalFixture(t, buyer, staff, crypto.randomUUID());
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(folder))
    .filter((n) => n.endsWith(".sql"))
    .sort())
    await db.exec(await readFile(new URL(name, folder), "utf8"));
  const one = async (q, args = []) => (await db.query(q, args)).rows[0];
  await db.exec("set role authenticated");
  await one("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({ sub: buyer, role: "authenticated", is_anonymous: false }),
  ]);
  const org = (
    await one(
      "insert into organizations(owner_id,name) values($1,'Sandbox caps') returning id",
      [buyer],
    )
  ).id;
  const req = await one(
    "insert into procurement_requests(organization_id,created_by,details) values($1,$2,$3) returning id,updated_at::text",
    [org, buyer, brief],
  );
  const project = await one(
    "select submit_sourcing_request($1,$2,$3,true) id",
    [org, req.id, req.updated_at],
  );
  await db.exec("set role service_role");
  const scope = "Identify performance cap factories only. No RFQs.";
  assert.equal(
    (
      await one("select record_intake_decision($1,0,'approve',$2,$3) ok", [
        project.id,
        scope,
        staff,
      ])
    ).ok,
    true,
  );
  const save = (p) =>
    one(
      "update procurement_report_orders set director_plan=$1 returning director_plan",
      [p],
    );
  const initial = assess(brief, staff, at);
  await assert.rejects(save(initial), /Invalid director update/);
  await db.exec(
    "update procurement_report_orders set paid_at=now(), stripe_event_id='evt_fixture', stripe_session_id='cs_live_fixture'",
  );
  await assert.rejects(save(initial), /Invalid director update/);
  await db.exec(
    "update procurement_report_orders set stripe_session_id='cs_test_golf'",
  );
  const { brief: input } = await one(
    "select brief from director_sandbox_inputs",
  );
  assert.equal(input.target_pricing, undefined);
  const plan = assess(input, staff, at);
  assert.match(plan.strategy, /10,000 caps per SKU/);
  assert.equal(plan.questions.length, 2);
  await save(plan);
  await assert.rejects(
    save({ ...plan, strategy: "Competing draft" }),
    /Invalid director update/,
  );
  assert.equal(
    updatePlan(
      plan,
      null,
      form({ intent: "approve", confirmed: "on" }),
      staff,
      at,
    ),
    null,
  );
  const discover = async () =>
    runSourcingWorkflow(
      {
        productName: input.product_name,
        productDescription: input.product_description,
        annualVolume: input.annual_volume,
        deliveryLocation: input.delivery_location,
      },
      scope,
      "",
      async () =>
        Array.from({ length: 5 }, (_, i) => ({
          name: "Simulated factory " + i,
          url: "https://example.org/cap/" + i,
          origin: "staff",
          observation: "Simulated embroidery capability",
        })),
      at.slice(0, 10),
    );
  const research = async (result) =>
    one(
      "update procurement_report_orders set fulfillment_status='in_progress',research_workflow=$1,research_draft=$2 returning research_workflow",
      [result.workflow, result.draft],
    );
  const result = await discover();
  await assert.rejects(research(result), /Director approval/);
  let approved = updatePlan(
    plan,
    null,
    form({
      intent: "approve",
      confirmed: "on",
      note: "No certification required. Inspect embroidery alignment.",
    }),
    staff,
    at,
  );
  assert.equal(stage(approved, null), "Supplier research");
  await save(approved);
  const { research_workflow: run } = await research(result);
  assert.equal(run.research.length, 5);
  assert.equal(stage(approved, run), "Supplier risk");
  assert.equal(stage(approved, { ...run, research: [] }), "Evidence hold");
  const publish = (w) =>
    one(
      "update procurement_report_orders set fulfillment_status='delivered',report_delivered_at=now(),report_text=$1,research_workflow=$2,research_draft=null returning id",
      [
        result.draft,
        {
          ...w,
          quality: {
            ...w.quality,
            status: "approved",
            reviewerId: staff,
            approvedAt: at,
          },
        },
      ],
    );
  await assert.rejects(publish(run), /Review the current evidence/);
  const review = (p, w) =>
    updatePlan(
      p,
      w,
      form({
        intent: "review",
        confirmed: "on",
        note: "Simulated factories only. Capacity unknown for all five.",
      }),
      staff,
      at,
    );
  const reviewed = review(approved, run);
  await save(reviewed);
  const { research_workflow: rerun } = await research(await discover());
  assert.equal(stage(reviewed, rerun), "Supplier risk");
  await assert.rejects(publish(rerun), /Review the current evidence/);
  const final = review(reviewed, rerun);
  await save(final);
  const logged = updatePlan(
    final,
    rerun,
    form({
      intent: "log",
      minutes: "45",
      cost: "2.30",
      note: "Review factory evidence",
    }),
    staff,
    at,
  );
  await save(logged);
  const stored = (
    await one("select director_plan from procurement_report_orders")
  ).director_plan;
  assert.equal(stored.entries[0].cents, 230);
  assert.equal(stored.entries[0].minutes, 45);
  assert.equal(stage(stored, rerun), "Quality review");
  assert.ok(reportHasReviewedCitation(result.draft, rerun.research));
  await publish(rerun);
  await db.exec("set role authenticated");
  await assert.rejects(
    one("select director_plan from procurement_report_orders"),
    { code: "42501" },
  );
  await assert.rejects(one("select brief from director_sandbox_inputs"), {
    code: "42501",
  });
  assert.equal(
    (await one("select fulfillment_status from procurement_report_orders"))
      .fulfillment_status,
    "delivered",
  );
});
