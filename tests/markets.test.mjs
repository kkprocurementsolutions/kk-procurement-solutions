import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { refresh, flag, change, indicators } from "../src/markets/data.ts";
const snapshot = JSON.parse(readFileSync("src/markets/snapshot.json"));
const now = new Date(snapshot[0].checked);
test("all five readings have complete change windows", () => {
  assert.deepEqual(
    snapshot.map((s) => s.id),
    indicators.map((i) => i.id),
  );
  for (const s of snapshot)
    for (const n of [1, 3, 6, 12]) assert(Number.isFinite(change(s, n)));
});
const s = snapshot[0];
const rows = s.points.map((p) => ({
  year: p.month.slice(0, 4),
  period: "M" + p.month.slice(5),
  value: p.value,
}));
const load = (data) => async () => ({
  status: "REQUEST_SUCCEEDED",
  Results: { series: [{ seriesID: s.id, data }] },
});
test("failures or missing data retain snapshot and pause estimates", async () => {
  for (const fn of [
    async () => {
      throw Error();
    },
    load(rows.slice(1)),
    load([...rows.slice(1), rows[12]]),
    load([...rows.slice(0, 12), { ...rows[12], value: "-" }]),
  ]) {
    const r = await refresh(s, fn, now);
    assert(r.fallback);
    assert.deepEqual(r.points, s.points);
    assert(flag(r, now));
  }
});
test("accept revisions and flag jumps and stale readings", async () => {
  const r = await refresh(
    s,
    load([...rows.slice(0, 12), { ...rows[12], value: rows[11].value * 1.25 }]),
    now,
  );
  assert(!r.fallback);
  assert.match(flag(r, now), /Large move/);
  assert.match(flag(s, new Date("2099-01-01")), /Delayed/);
});
