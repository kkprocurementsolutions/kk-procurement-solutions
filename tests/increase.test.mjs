import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/procurement/increase.ts";
test("annual exposure and proposed offer use separate baselines", () => {
  const r = analyze(8.5, 100000, 12, [50, 20, 10, 0], [6, 4, 4, 0], 3.5);
  assert.equal(r.added, 102000);
  assert.ok(Math.abs(r.modeled - 4.2) < 1e-9);
  assert.equal(Math.round(r.difference), 66300);
  assert.equal(r.avoidance, 72250);
  assert.equal(r.unchanged, 20);
});
test("reject invalid percentages and missing values", () => {
  for (const x of [NaN, -1, 101, Infinity])
    assert.equal(analyze(1, 1, 5, [x, 0, 0, 0], [1, 0, 0, 0], 2), null);
  assert.equal(analyze(1, 1, 5, [55, 50, 0, 0], [1, 0, 0, 0], 2), null);
  assert.equal(analyze(1, 1, 5, [20, 50, 0, 0], [1, 0, 0, 0], 6), null);
});
test("account for cost reductions and below-model requests", () => {
  assert.equal(
    analyze(10, 20, 4, [50, 0, 0, 0], [-10, 0, 0, 0], 0).modeled,
    -5,
  );
  assert.equal(
    analyze(10, 20, 4, [50, 0, 0, 0], [10, 0, 0, 0], 0).difference,
    -2,
  );
});
