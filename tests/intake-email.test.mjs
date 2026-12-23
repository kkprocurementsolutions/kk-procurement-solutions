import test from "node:test";
import assert from "node:assert/strict";
import {
  emailEnabled,
  sandboxMailEnabled,
  sandboxNotice,
  intakeEmail,
  deliverIntake,
} from "../src/procurement/intake-email.ts";
const id = "00000000-0000-4000-8000-000000000001";
const brief = {
  request_id: id,
  workspace: "Golf",
  details: {
    product_name: "Caps\r\nBcc: fake",
    order_quantities: "10000 per SKU",
    annual_volume: "40000 annual",
    materials: "polyester",
    target_pricing: "PRIVATE",
    attachment: "PRIVATE",
    recipient: "PRIVATE",
  },
};
test("intake delivery requires explicit production configuration", () => {
  const env = {
    VERCEL_ENV: "production",
    KK_INTAKE_EMAIL_ENABLED: "true",
    NEXT_PUBLIC_SUPABASE_URL: "https://wugnlrrdohzuvcacrmhf.supabase.co",
  };
  assert.ok(emailEnabled(env));
  for (const field of Object.keys(env))
    assert.equal(emailEnabled({ ...env, [field]: "preview" }), false);
});
test("sandbox alerts require an explicit local sandbox and dedicated key", () => {
  const env = {
    NODE_ENV: "development",
    KK_SANDBOX_INTAKE_EMAIL: "true",
    NEXT_PUBLIC_SUPABASE_URL: "https://wkwgaboghnoguwxjihxo.supabase.co",
    KK_SANDBOX_RESEND_KEY: "fixture",
  };
  assert.ok(sandboxMailEnabled(env));
  for (const patch of [
    { NODE_ENV: "production" },
    { VERCEL: "1" },
    { VERCEL_ENV: "preview" },
    { KK_INTAKE_EMAIL_ENABLED: "true" },
    { RESEND_API_KEY: "fixture" },
    { KK_SANDBOX_RESEND_KEY: "" },
    { KK_SANDBOX_INTAKE_EMAIL: "false" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://example.test" },
  ])
    assert.equal(sandboxMailEnabled({ ...env, ...patch }), false);
  const notice = sandboxNotice(intakeEmail(id, brief));
  assert.match(notice.subject, /^\[Sandbox\]/);
  assert.match(notice.text, /127\.0\.0\.1:4197/);
  assert.doesNotMatch(notice.text, /PRIVATE|https:\/\/kk-procurement/);
  assert.deepEqual(notice.to, ["contact@kk-procurement-solutions.com"]);
});
test("mail includes intake fields, no confidential pricing, fixed envelope and stable retry key", async () => {
  const attempts = [];
  let marked = false;
  const io = {
    load: async () => (marked ? null : brief),
    send: async (m, k) => {
      attempts.push([m, k]);
      if (attempts.length === 1) throw Error();
      return true;
    },
    mark: async () => (marked = true),
  };
  assert.equal(await deliverIntake(id, io), "accepted");
  assert.equal(await deliverIntake(id, io), "skipped");
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
  const [msg, key] = attempts[0];
  assert.equal(key, "intake/" + id);
  assert.deepEqual(msg.to, ["contact@kk-procurement-solutions.com"]);
  assert.doesNotMatch(msg.subject, /Caps|Bcc/);
  assert.doesNotMatch(msg.text, /PRIVATE|\nBcc/);
  for (const word of ["10000 per SKU", "40000 annual", "polyester", id])
    assert.ok(msg.text.includes(word));
});
test("failed delivery or recording leaves submission available for review", async () => {
  let marks = 0;
  const io = {
    load: async () => brief,
    send: async () => false,
    mark: async () => {
      marks++;
      return false;
    },
  };
  assert.equal(await deliverIntake(id, io), "pending");
  assert.equal(marks, 0);
  assert.equal(
    await deliverIntake(id, { ...io, send: async () => true }),
    "pending",
  );
  assert.equal(marks, 1);
});

test("hosted rehearsal fails closed outside isolated preview", () => {
  const env = {
    VERCEL_ENV:"preview",VERCEL:"1",VERCEL_URL:"kk-phase19-abc.vercel.app",
    KK_HOSTED_SANDBOX:"true",KK_SANDBOX_INTAKE_EMAIL:"true",KK_SANDBOX_RESEND_KEY:"fixture",
    NEXT_PUBLIC_SUPABASE_URL:"https://wkwgaboghnoguwxjihxo.supabase.co",
    KK_PROCUREMENT_CHECKOUT_ORIGIN:"https://kk-phase19-abc.vercel.app",
  };
  assert.equal(sandboxMailEnabled(env),true);
  assert.ok(sandboxNotice(intakeEmail(id,brief),env).text.includes(env.KK_PROCUREMENT_CHECKOUT_ORIGIN));
  for (const patch of [{VERCEL_ENV:"production"},{KK_STRIPE_LIVE_SECRET_KEY:"x"},{RESEND_API_KEY:"x"},
    {VERCEL_URL:"wrong.vercel.app"},{KK_HOSTED_SANDBOX:"false"},{NEXT_PUBLIC_SUPABASE_URL:"https://example.com"}])
    assert.equal(sandboxMailEnabled({...env,...patch}),false);
});
