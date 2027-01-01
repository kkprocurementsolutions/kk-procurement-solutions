import { notices } from "../src/price/notices.ts";
import test from "node:test";
import assert from "node:assert/strict";
test("test notices reflect publication and full revocation", () => {
  const messages = (published, cents) =>
    JSON.stringify(notices("365d57c3", published, cents));
  assert.doesNotMatch(messages(false, 0), /Download/);
  assert.match(messages(true, 0), /Download/);
  assert.match(messages(true, 4900), /49.00/);
  assert.match(messages(true, 4900), /Download/);
  assert.doesNotMatch(messages(true, 14900), /Download private/);
  assert.match(messages(true, 14900), /Full refund/);
});
