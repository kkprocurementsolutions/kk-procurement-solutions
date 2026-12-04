# Supplier discovery execution architecture

## Execution stages

| Stage | Contract | Gate |
| --- | --- | --- |
| Procurement Director | Versioned request to missing-field list or bounded research plan | Await clarification and payment before metered research |
| Supplier Discovery | Approved search plan to deduplicated candidates, dated sources and claim-to-source links | Only configured search and extraction adapters |
| Supplier Risk | Candidate evidence to risk indicators, provenance and independent verification questions | Preserve supplier-reported facts and unknowns explicitly |
| Quality Assurance | Evidence records to validation findings, factor scores and review queue | Block release until deterministic validation and reviewer approval |

Create report artifacts from the same approved revision. Persist observations, input/output schema versions, prompt and model versions, source retrieval dates and execution metadata per task. Do not publish incomplete drafts, fixtures or unsupported findings. Aim for 5–15 candidates when evidence is sufficient. Return fewer when justified.

## Durable execution

Persist tasks with organization/project IDs, stage dependencies, attempt counters, idempotency keys and retry eligibility. Claim work transactionally with an expiring lease and a fencing token. A worker must present its current token to commit completion. A sweeper recovers expired leases. Schedule transient retries with bounded backoff and route repeated failures or invalid evidence to review. Record task outputs and enqueue the next stage atomically. Make notifications and report artifacts idempotent by revision. Pause and retry are audited admin operations.

Set limits for search calls, requests, concurrency and total metered spend per project. Reserve budget before calling a provider and record measured usage and provider request IDs afterward. Keep operational logs free of customer documents, target prices and secrets. Provide metrics for failures, runtime, review rate, intervention time and costs.

## Trust and evidence

Use typed allowlisted tools, scoped credentials, read-only research and validated output schemas. Treat source text and document text as data. Restrict network egress and do not pass arbitrary model-supplied URLs directly to a fetcher. Use provider-returned provenance IDs for claims, preserve research dates and check citations and supporting passages in review. Keep approval decisions outside prompts. Public business contact research uses approved business sources. File processing remains quarantined and separate from research tools.

The starter scoring module weights product alignment (25%), geography (10%), manufacturing evidence (20%), certification evidence (10%), commercial fit (10%), export evidence (5%), information completeness (10%) and source reliability (10%). An unknown factor contributes no weight to the score denominator and decreases evidence coverage. A score measures alignment over assessed factors and must be displayed alongside coverage. A supported negative finding can receive zero. Citation integrity checks confirm reference structure; reviewers confirm claim support.

## Later agents

Phase 2 adds RFQ Management, Cost Analysis and Negotiation Intelligence. Keep communications behind explicit approval, calculations deterministic and all commercial decisions with customers. Phase 3 adds Market Intelligence, Spend Analysis and Account Management. Phase 4 adds Sales Intelligence and Marketing, with draft review before any authorized outreach. All stages inherit the same organization boundaries and execution controls.

## Local verification

Run `npm run test:procurement` with Node 22. The in-process starter checks intake completeness, passes a bounded public description to an injected provider, scores evidence, and returns a review-only result with a simulation or live label. Tests use explicitly simulated candidates. Persistent orchestration, provider credential configuration and publication are future Phase 1 increments.
