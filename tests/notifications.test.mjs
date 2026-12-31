import { test } from "node:test";
import assert from "node:assert/strict";
import {
  healthNotices,
  paidNotice,
  deliverNotices,
} from "../src/procurement/notifications.ts";
import { emailEnabled } from "../src/procurement/intake-email.ts";
const row = {
  company: "Test\nCompany",
  email: "qa@example.org",
  answers: [0, 0, 1, 0, 2, 2, 2, 2, 2, 2],
  consent_version: "review-v1",
};
const inbox = "contact@kk-procurement-solutions.com";
test("only valid review results are sent, with staff details isolated", () => {
  assert.deepEqual(healthNotices("id", { ...row, consent_version: "" }), []);
  assert.deepEqual(healthNotices("id", { ...row, answers: [] }), []);
  const [staff, customer] = healthNotices("id", row);
  assert.deepEqual(staff.message.to, [inbox]);
  assert.match(staff.message.text, /health-score\?request=id/);
  assert.doesNotMatch(staff.message.subject, /\n/);
  assert.deepEqual(customer.message.to, [row.email]);
  assert.equal(customer.message.replyTo, inbox);
  assert.doesNotMatch(customer.message.text, /staff|Company|qa@example/);
  assert.match(customer.message.text, /65\/100/);
  assert.match(staff.message.text, /\$199/);
  assert.match(staff.message.text, /\$299/);
  for (const answers of [row.answers, Array(10).fill(2)]) {
    assert.doesNotMatch(
      healthNotices("id", { ...row, answers })[1].message.text,
      /https?:|\$|Sourcing Report|Savings Assessment/,
    );
  }
  assert.notEqual(customer.key, staff.key);
});
test("a transient error retries the same notice without duplicating its counterpart", async () => {
  const sent = [];
  await deliverNotices(
    healthNotices("id", row),
    async (_, key) => {
      sent.push(key);
      return sent.length > 1;
    },
    async () => {},
  );
  assert.deepEqual(sent, [
    "health-staff/id",
    "health-staff/id",
    "health-results/id",
  ]);
});
test("paid order amounts, references and staff links", () => {
  for (const [kind, amount, path] of [
    ["sourcing", "$199", "staff#order-abc"],
    ["savings", "$299", "staff/savings#approved"],
  ]) {
    const { message, key } = paidNotice(kind, "abc");
    assert.deepEqual(message.to, [inbox]);
    assert.ok(message.subject.includes(amount) && message.text.includes(path));
    assert.equal(key, "payment-" + kind + "/abc");
  }
});
test("KK production intake defaults on only for the intended project", () => {
  const env = {
    VERCEL_ENV: "production",
    VERCEL_PROJECT_ID: "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl",
    NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co",
  };
  assert.ok(emailEnabled(env));
  assert.ok(!emailEnabled({ ...env, VERCEL_ENV: "preview" }));
  assert.ok(!emailEnabled({ ...env, KK_INTAKE_EMAIL_ENABLED: "false" }));
});
