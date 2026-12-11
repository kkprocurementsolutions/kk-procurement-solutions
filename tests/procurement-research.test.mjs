import assert from "node:assert/strict";
import test from "node:test";
import { createResearchDraft } from "../src/procurement/research-draft.ts";
import { reportHasReviewedCitation, runSourcingWorkflow, staffSupplierLeads } from "../src/procurement/sourcing-workflow.ts";
import { runResearch } from "../src/procurement/research.ts";

const request = {
  productName: "Sample enclosure",
  productDescription: "Injection-molded enclosure",
  annualVolume: "50,000",
  deliveryLocation: "Chicago",
};

test("incomplete intake stops before provider research", async () => {
  const provider = {
    mode: "simulated",
    discover: async () => assert.fail("Provider should not receive an incomplete request"),
  };
  assert.deepEqual(await runResearch({ ...request, annualVolume: "" }, provider, "2026-12-04"), {
    status: "needs_clarification",
    missingFields: ["annualVolume"],
  });
});

test("the provider receives the public research plan and its results require review", async () => {
  const provider = {
    mode: "simulated",
    async discover(plan) {
      assert.deepEqual(plan, {
        productName: request.productName,
        productDescription: request.productDescription,
      });
      return [{
        name: "Simulated candidate",
        sources: [],
        assessments: { manufacturing: { rating: 100, rationale: "Fixture", sourceIds: ["missing"] } },
      }];
    },
  };
  const result = await runResearch(request, provider, "2026-12-04");
  assert.equal(result.status, "requires_review");
  assert.equal(result.mode, "simulated");
  assert.equal(result.candidates[0].fit.score, null);
  assert.match(result.candidates[0].fit.issues[0], /unsupported assessment/);
});

test("draft cites catalog matches and leaves unmatched requests for staff research", async () => {
  const scope = "Reviewed supplier discovery scope";
  const asOf = "2026-12-10";
  assert.equal(await createResearchDraft({ ...request, annualVolume: "" }, scope, asOf), null);
  const unmatched = await createResearchDraft(request, scope, asOf);
  assert.match(unmatched, /No candidates were identified/);
  assert.doesNotMatch(unmatched, /Hammond/);
  const matched = await createResearchDraft({ ...request, productName: "Die-cast aluminum enclosure" }, scope, asOf);
  assert.match(matched, /Hammond Manufacturing/);
  assert.match(matched, /https:\/\/www.hammfg.com/);
  assert.match(matched, /Open fit checks: Product alignment/);
  assert.match(matched, /Manufacturing evidence: .*\[hammond-catalog, hammond-machining\]/);
  assert.match(matched, /Price, MOQ, capacity, availability and delivered lead time require a supplier quote/);
  assert.match(matched, /RFQ and qualification plan/);
});

test("paid-order workflows preserve sourced evidence, track risk and hold unverified results for review", async () => {
  const trusted = staffSupplierLeads("Example OEM | https://example.com/factory#overview | Factory shows in-house embroidery.");
  assert.equal(staffSupplierLeads("Bad | javascript:alert(1) | Invalid"), null);
  const search = { name: "Another lead", url: "https://example.org/factory", observation: "Search result", origin: "search" };
  const result = await runSourcingWorkflow(request, "Approved scope", "public cap search", async () => [
    ...trusted, ...trusted, search,
  ], "2026-12-10");
  assert.equal(result.workflow.director.publicQuery, "public cap search");
  assert.equal(result.workflow.research.length, 2);
  assert.deepEqual(result.workflow.risk.map(({ status }) => status), ["qualification_pending", "source_unverified"]);
  assert.equal(result.workflow.quality.status, "awaiting_review");
  assert.match(result.draft, /Staff evidence note: Factory shows in-house embroidery/);
  assert.equal(reportHasReviewedCitation(result.draft, trusted), true);
  assert.equal(reportHasReviewedCitation("https://example.com/factory-unverified", trusted), false);

  const libraryLead = { ...trusted[0], libraryReviewedOn: "2026-12-01" };
  const fromLibrary = await runSourcingWorkflow(request, "Approved scope", "", async () => [libraryLead], "2026-12-10", "golf cap");
  assert.equal(fromLibrary.workflow.director.libraryQuery, "golf cap");
  assert.match(fromLibrary.draft, /library source reviewed 2026-12-01/);
  assert.equal(fromLibrary.workflow.quality.status, "awaiting_review");

  const unverified = await runSourcingWorkflow(request, "Approved scope", "public cap search", async () => [search], "2026-12-10");
  assert.equal(unverified.workflow.quality.status, "awaiting_evidence");
  const empty = await runSourcingWorkflow(request, "Approved scope", "public cap search", async () => [], "2026-12-10");
  assert.equal(empty.workflow.quality.status, "no_leads");
  const incomplete = await runSourcingWorkflow(
    { ...request, annualVolume: "" }, "Approved scope", "query",
    async () => assert.fail("Incomplete intake must not call the provider"), "2026-12-10",
  );
  assert.equal(incomplete.status, "needs_clarification");
});
