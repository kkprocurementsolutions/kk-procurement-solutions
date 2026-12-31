import test from "node:test";
import assert from "node:assert/strict";
import { source, issues, digest, validTopics } from "../src/growth/model.ts";
import { indicators } from "../src/markets/data.ts";
const now = new Date("2026-12-31T13:00Z");
const series = indicators.map(({ id }, i) => ({
  id,
  fetchedAt: now.toISOString(),
  fallback: false,
  points: Array.from({ length: 13 }, (_, j) => ({
    month: new Date(Date.UTC(2025, 10 + j)).toISOString().slice(0, 7),
    value: j === 12 ? [95, 105, 102, 97, 100][i] : 100,
    preliminary: !i,
  })),
}));
const all = indicators.map((i) => i.slug);
test("all five selections, moves in either direction and preliminary labels", () => {
  assert.ok(validTopics(all));
  assert.ok(
    !validTopics([]) &&
      !validTopics(["steel", "steel"]) &&
      !validTopics(["gas"]),
  );
  const rows = issues(series, all, now);
  assert.equal(rows.length, 5);
  assert.deepEqual(
    rows.filter((r) => r.big).map((r) => r.slug),
    ["steel", "aluminum"],
  );
  assert.match(rows[0].text, /preliminary/);
  assert.match(digest(rows, "stop", "street").subject, /alert/);
  assert.match(digest(rows.slice(2), "stop", "street").subject, /monthly/);
  assert.equal(issues(series, ["copper"], now).length, 1);
});
test("stale, delayed, fallback and exceptional movements held", () => {
  const s = series[0];
  for (const patch of [
    { fallback: true },
    { fetchedAt: "2026-10-10" },
    { points: s.points.map((p) => ({ ...p, month: "2026-07" })) },
    { points: s.points.map((p, i) => (i === 12 ? { ...p, value: 110 } : p)) },
  ]) {
    assert.deepEqual(issues([{ ...s, ...patch }], all, now), []);
  }
});
test("source labels discard raw referrer and query details", () => {
  assert.equal(source("https://www.google.com/?q=abc", "", ""), "Search");
  assert.equal(source("https://www.linkedin.com/feed", "", ""), "Social");
  assert.equal(source("", "email", ""), "Email");
  assert.equal(source("https://abc.com", "cpc", ""), "Paid");
  assert.equal(source("", "", ""), "Direct");
});
