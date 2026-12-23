import test from "node:test";
import assert from "node:assert/strict";
import {assessmentCopy} from "../src/procurement/manual-assessment.ts";
import {sections} from "../app/portal/savings/sections.ts";
test("reviewed eight-page assessment reproduces from stored order and rejects overflow",async()=>{
const b={start:"2025-01",end:"2025-12",cents:6815000,lines:6,suppliers:6};
const text="KK8|"+sections.map((h,i)=>(i?"@@PAGE "+(i+1)+" ":"")+h+"\nReview coded records, actual rates and evidence.").join("\n\n");
const render=(date,content=text)=>assessmentCopy(b,"Compare paper and label prices.",content,date,false);
const preview=await render("2026-12-23T12:00:00.000Z");
assert.deepEqual(preview,await render("2026-12-23T12:00:00+00:00"));
assert.equal(preview.toString("latin1").match(/\/Type \/Page\b/g).length,8);
assert.notDeepEqual(preview,await render("2026-12-23T12:00:00.000Z",text+" New text"));
await assert.rejects(render("2026-12-23T12:00:00.000Z",text+"\nline".repeat(100)),/overflow/);
});
