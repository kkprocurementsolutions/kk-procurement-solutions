import assert from "node:assert/strict";
import test from "node:test";
import { assessFit } from "../src/procurement/evidence.ts";

const today = "2026-12-04";
const source = { id: "fixture", url: "https://example.test/source", researchedOn: today };
const assessment = { rating: 80, rationale: "Synthetic test evidence", sourceIds: [source.id] };

test("unknown factors are disclosed through coverage, while supported negatives count", () => {
  const result = assessFit([source], {
    productAlignment: assessment,
    geography: { ...assessment, rating: 0 },
  }, today);

  assert.equal(result.score, 57);
  assert.equal(result.evidenceCoverage, 35);
  assert.equal(result.factors.find(({ factor }) => factor === "manufacturing").rating, null);
  assert.deepEqual(result.issues, []);
});

test("unsupported claims cannot contribute to a score", () => {
  const result = assessFit([], { productAlignment: assessment }, today);
  assert.equal(result.score, null);
  assert.equal(result.evidenceCoverage, 0);
  assert.match(result.issues[0], /unsupported assessment/);
});

test("duplicate references, unsafe hyperlinks and invalid or future dates are rejected", () => {
  for (const sources of [
    [source, source],
    [{ ...source, url: "javascript:void(0)" }],
    [{ ...source, url: "https://user@example.test" }],
    [{ ...source, researchedOn: "2026-02-31" }],
    [{ ...source, researchedOn: "2026-12-05" }],
  ]) {
    const result = assessFit(sources, { productAlignment: assessment }, today);
    assert.equal(result.score, null);
    assert.equal(result.issues.length, sources.length + 1);
  }
});
