import { test } from "node:test";
import assert from "node:assert/strict";
import { assess } from "../src/health-score.ts";
import { intake } from "../src/health/intake.ts";

test("every answer combination has a bounded score and ranked areas", () => {
  for (let n = 0; n < 3 ** 10; n++) {
    const answers = Array.from(n.toString(3).padStart(10, "0"), Number);
    const { score, rows } = assess(answers);
    assert.equal(
      score,
      answers.reduce((s, v) => s + 5 * v, 0),
    );
    assert.ok(
      rows.every(
        (r, i) => r.action && r.href && (!i || r.score >= rows[i - 1].score),
      ),
    );
  }
});
test("a gap in price review recommends the assessment", () => {
  const answers = Array(10).fill(2);
  answers[3] = 0;
  const first = assess(answers).rows[0];
  assert.match(first.action, /material share/);
  assert.equal(first.href, "/procurement-savings-assessment");
});
test("only consented, valid requests reach staff with server-computed scores", () => {
  const input = {
    company: "Test",
    email: "Test@example.org",
    answers: Array(10).fill(1),
    score: 100,
    consent: "on",
  };
  assert.equal(intake(input).score, 50);
  assert.equal(intake(input).email, "test@example.org");
  for (const invalid of [
    { answers: [] },
    { answers: Array(10).fill(3) },
    { answers: Array(10).fill("1") },
    { company: " " },
    { email: "bad" },
    { consent: false },
    { website: "bot" },
  ])
    assert.equal(intake({ ...input, ...invalid }), null);
});
