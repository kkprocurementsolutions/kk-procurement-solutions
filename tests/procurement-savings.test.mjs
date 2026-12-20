import test from "node:test";
import assert from "node:assert/strict";
import { readBrief, example, header, readPurchases } from "../src/procurement/savings.ts";

test("furniture excerpt totals and inclusive purchasing period", () => {
  const form = new FormData();
  form.set("goal", "Compare hinge pricing");
  form.set("csv", example);
  form.set("start", "2025-12");
  form.set("end", "2026-11");
  const b = readBrief(form);
  assert.deepEqual([b.cents, b.lines, b.categories, b.suppliers], [34800000, 4, 2, 4]);
  for (const end of ["2026-04", "2026-12", "2026-13", ""]) {
    form.set("end", end);
    assert.throws(() => readBrief(form));
  }
});

test("reject unsupported or unsafe purchase rows", () => {
  const row = "Hardware,A,H35,each,12,2.40";
  for (const csv of [header, row, row.replace("A,", "=1,"), row.replace("12,", "-2,"), row+"9", Array(1001).fill(row).join("\n")]) {
    assert.throws(() => readPurchases(csv === row ? csv : header+"\n"+csv));
  }
});
