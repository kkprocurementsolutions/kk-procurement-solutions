import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareEnhanced} from "../src/procurement/enhanced-report.ts";
import {discoveryPdf} from "../src/procurement/discovery-pdf.ts";

for (const name of ["Packaging","Golf-caps"]) {
  test(name+" builds eight pages from paid specifications and reviewed evidence",async()=>{
    const {brief,packet}=JSON.parse(readFileSync(new URL("./fixtures/"+name+".json",import.meta.url)));
    packet.orderId="one";
    const prepare=()=>prepareEnhanced(JSON.stringify(packet),"one",brief,"staff");
    const {input,report}=prepare();
    assert.equal(input.brief.orderQuantities,brief.order_quantities);
    assert.equal(input.brief.materials,brief.materials);
    assert.ok(!JSON.stringify(input).includes("CONFIDENTIAL-TEST-ONLY"));
    const bytes=await discoveryPdf(input,report);
    assert.equal(Buffer.from(bytes).toString("latin1").match(/\/Type \/Page\b/g).length,8);
    for(const change of [{date:"2099-01-01"},{url:"http://localhost"},{quotes:{}},{name:brief.supplier_list.split(" |")[0]}]){
      const orig=packet.sources[0];
      packet.sources[0]={...orig,...change};
      assert.equal(!!prepare(),false);
      packet.sources[0]=orig;
    }
    packet.orderId="two";
    assert.equal(prepare(),null);
  });
}

test("manual report accepts confirmed scope lines only for missing or unsafe fields",async()=>{
  const {brief,packet}=JSON.parse(readFileSync(new URL("./fixtures/Packaging.json",import.meta.url)));
  packet.orderId="sample";
  const prepare=()=>prepareEnhanced(JSON.stringify(packet),"sample",brief,"staff");
  brief.materials="";
  brief.product_description="x".repeat(201);
  delete brief.order_quantities;
  assert.equal(prepare(),null);
  const valid=["Report Specification = Custom kraft mailer","Report Materials = E-flute kraft","Report Order quantities = 2,500 boxes per design"].join("\r\n");
  for(const bad of ["Packlane","https://example.com","x".repeat(201),"","Packola"]){
    brief.approved_scope=valid.replace("E-flute kraft",bad);
    assert.equal(prepare(),null);
  }
  brief.approved_scope=valid+"\nReport Annual volume = 1 box";
  assert.equal(prepare(),null);
  brief.approved_scope=valid+"\nReport Materials = Paper";
  assert.equal(prepare(),null);
  brief.approved_scope=valid;
  const {input,report}=prepare();
  assert.equal(input.brief.materials,"E-flute kraft");
  assert.equal(input.brief.orderQuantities,"2,500 boxes per design");
  assert.equal(input.brief.annualVolume,brief.annual_volume);
  assert.equal(Buffer.from(await discoveryPdf(input,report)).toString("latin1").match(/\/Type \/Page\b/g).length,8);
});
