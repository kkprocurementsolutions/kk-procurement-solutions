import assert from "node:assert/strict";
import test from "node:test";
import { sampleCandidates, sampleReportCsv, sampleResearchDate } from "../src/procurement/sample-report.ts";

test("sample candidates have traceable assessments and show unknown factors", () => {
  assert.equal(new Set(sampleCandidates.map(({ name }) => name)).size, 5);
  for (const { sources, fit, verify } of sampleCandidates) {
    assert.deepEqual(fit.issues, []);
    assert.ok(fit.score > 0 && fit.score <= 100);
    assert.ok(fit.evidenceCoverage > 0 && fit.evidenceCoverage < 100);
    assert.equal(fit.factors.find(({ factor }) => factor === "certifications").rating, null);
    assert.ok(sources.every(({ researchedOn }) => researchedOn === sampleResearchDate));
    assert.ok(verify.length > 0);
  }
});

test("CSV carries every candidate, evidence coverage, and source URLs", () => {
  const csv = sampleReportCsv();
  const records = csv.trimEnd().split("\r\n");
  assert.equal(records.length, sampleCandidates.length + 1);
  for (const { name, sources, fit } of sampleCandidates) {
    const line = records.find((record) => record.startsWith(`"${name}",`));
    assert.ok(line);
    assert.ok(line.includes(`,"${fit.evidenceCoverage}",`));
    for (const { url } of sources) assert.ok(line.includes(url));
  }
});
