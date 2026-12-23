import test from "node:test";
import assert from "node:assert/strict";
import { reviewPath } from "../src/procurement/staff-review.ts";
import { deliverSavingsNotice } from "../src/procurement/savings-notice.ts";
import { intakeEmail } from "../src/procurement/intake-email.ts";
const id = "12345678-1234-4567-89ab-123456789abc";
const load = async () => ({
  updated_at: new Date().toISOString(),
  feedback: null,
  brief: { suppliers: "PRIVATE" },
});
test("both notices go only to KK and link to the individual staff review", async () => {
  const discovery = intakeEmail(id, {
    request_id: id,
    workspace: "Demo",
    details: {},
  });
  let msg;
  assert.equal(
    await deliverSavingsNotice(id, 2, {
      load,
      send: async (m) => {
        msg = m;
        return true;
      },
    }),
    "accepted",
  );
  for (const [notice, path] of [
    [discovery, "intake"],
    [msg, "savings"],
  ]) {
    assert.deepEqual(notice.to, ["contact@kk-procurement-solutions.com"]);
    assert.ok(
      notice.text.includes(
        "https://kk-procurement-solutions.com" + reviewPath(path + "." + id),
      ),
    );
    assert.equal(
      reviewPath(path + "." + id),
      "/portal/staff/" + path + "?request=" + id,
    );
  }
  assert.match(msg.subject, /New \$299/);
  assert.doesNotMatch(JSON.stringify(msg), /PRIVATE/);
});
test("review return rejects foreign paths, extra parameters and invalid IDs", () => {
  for (const s of [
    "//evil.test",
    "savings." + id + "&x=1",
    "intake." + id + ".x",
    "other." + id,
    null,
    {},
  ])
    assert.equal(reviewPath(s), null);
});
test("failed savings delivery stays pending and uses one key per revision", async () => {
  const keys = [];
  const io = {
    load: async () => ({ ...(await load()), feedback: "PRIVATE" }),
    send: async (m, k) => {
      keys.push(k);
      assert.match(m.subject, /Updated/);
      assert.doesNotMatch(m.text, /PRIVATE/);
      return false;
    },
  };
  for (const revision of [2, 4])
    assert.equal(await deliverSavingsNotice(id, revision, io), "pending");
  assert.deepEqual(
    keys,
    [2, 2, 4, 4].map((n) => "savings-intake/" + id + "/" + n),
  );
  assert.equal(
    await deliverSavingsNotice(id, 2, {
      load: async () => {
        throw Error();
      },
    }),
    "pending",
  );
});
test("skip missing, outdated and invalid assessments", async () => {
  let sends = 0;
  const send = async () => {
    sends++;
    return true;
  };
  for (const row of [null, { updated_at: "2020-01-01" }])
    assert.equal(
      await deliverSavingsNotice(id, 2, { load: async () => row, send }),
      "skipped",
    );
  assert.equal(await deliverSavingsNotice("bad", 2, { load, send }), "skipped");
  assert.equal(sends, 0);
});
