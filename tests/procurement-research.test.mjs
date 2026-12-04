import assert from "node:assert/strict";
import test from "node:test";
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
