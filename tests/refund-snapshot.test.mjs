import test from "node:test";
import assert from "node:assert/strict";
import { refundAlreadyRecorded as done } from "../src/procurement/refund-snapshot.ts";

const partial = {manual_refund_status:"partial",manual_refund_cents:1900,manual_refund_event_created:22,refund_status:null};
test("equivalent concurrent partial refund events can acknowledge the winning write", () => {
  assert.equal(done(partial,22,"partial",1900),true);
  assert.equal(done(partial,22,"partial",2000),false);
  assert.equal(done(partial,22,"pending",1900),false);
  assert.equal(done(null,22,"partial",1900),false);
});
test("older notifications and full refunds stay terminal while newer snapshots advance", () => {
  assert.equal(done(partial,21,null,0),true);
  assert.equal(done(partial,23,"succeeded",19900),false);
  assert.equal(done({...partial,manual_refund_status:"succeeded",manual_refund_cents:19900},24,"partial",1900),true);
  assert.equal(done({...partial,manual_refund_event_created:null},22,"partial",1900),false);
});
