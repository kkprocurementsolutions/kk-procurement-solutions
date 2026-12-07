# KK Procurement Solutions platform roadmap

## Existing site assessment

Baseline commit `bfbc811` is a Next.js 16.2.4 App Router site with React 19, TypeScript and Tailwind 4. It has Vercel project metadata locally, Vercel Analytics and Microsoft Clarity. Sanity powers `/blog`, article slugs and the embedded Studio. The public site includes services, industries, managed sourcing, contact, legal pages and a landed-cost calculator. Contact submissions use a server-side Resend key and a honeypot. No customer authentication, tenant database, private storage, payments or durable worker appears in the repository.

Reuse the root branding, navigation, contact flow, calculator and article infrastructure. Keep canonical URLs and article metadata. Confirm production sitemap, indexing, redirects, analytics settings and Vercel environment independently before any release. Existing contact handling merits request size limits and real rate limiting. Root-level session replay must be gated away from private routes before onboarding customers. Review the existing terms and privacy copy before handling customer files.

## Recommended architecture and infrastructure

Keep one Next.js application and the existing Sanity project for public editorial content. Use a separate KK-owned Supabase project for verified accounts, tenant data and private storage. Use server-side authorization on every private operation alongside RLS. Keep preview and production credentials, databases, Stripe webhooks and document buckets separate.

Use a replaceable durable worker adapter backed by Postgres and a managed scheduler or Trigger.dev. Use separate adapters for OpenAI structured extraction, licensed research, PDF generation and Resend notifications. Use Stripe Checkout in a test environment. Grant a single project entitlement only after a verified, deduplicated payment event matches the expected currency, amount, environment and project.

## Database migration plan

1. Create an isolated development instance. Establish organization membership, minimal user profile data, RLS and an atomic organization creation flow. Test direct Data API access as anonymous users and as two tenants.
2. Add requests, projects and document records. Carry organization IDs on dependent records and enforce composite foreign keys to prevent cross-tenant associations. Index membership and tenant-scoped lookup paths. Create the intake-review project in the submission transaction. Validate payment entitlement before enqueueing metered research.
3. Add tasks, runs, outputs, source-linked candidate evidence, report revisions, approval decisions, notifications, billing events, usage and audit entries. Use unique event and stage keys for retries and reconciliation. Keep service-only mutations outside customer grants.
4. Add private object policies and short-lived authorized download URLs. Validate file size, extension and content signatures. Quarantine pending malware checks and apply an approved retention and deletion policy to originals and derived files.
5. Validate additive migrations locally and in staging with isolation tests, backups and restore drills. Apply to production only after release approval. Phase 2 adds RFQs, quotations and cost models. Later phases add subscriptions, spend and market data, sales records and ERP integration.

[Supabase data security](https://supabase.com/docs/guides/database/secure-data) · [Supabase private storage controls](https://supabase.com/docs/guides/storage/security/access-control)

## Customer experience

Discover the service and scope, register, verify email, and create a company workspace. Save an intake draft with material, volume, geography, certifications, commercial constraints and optional private files. Review and confirm the submission. Show payment, clarification, research, review and delivery status in the portal. Deliver a cited web report, supplier detail views, PDF and comparison CSV. Report evidence gaps and keep estimates distinct from verified savings. Notify the customer once the approved revision is available.

## Estimated variable cost per sourcing project

Planning scenario only. At GPT-5 mini rates of $0.25 per million input tokens and $2 per million output tokens, 200,000 input tokens (including search context) and 25,000 output tokens cost about $0.10. Another 40 web searches at $0.01 per call bring model and search spend to roughly $0.50. Allow $1–$5 total for initial metered technical spend and retries before measuring actuals. Separately budget licensed datasets, hosting, storage and email minimums. A 15–45 minute review at an assumed $60/hour adds $15–$45. A future $199 domestic card sale at 2.9% + $0.30 adds about $6.07 in payment fees. Indicative variable total is $22–$56 before fixed costs, refunds and taxes. Record every attempt and reconcile actuals before approving a price or cap.

[OpenAI model and tool pricing](https://platform.openai.com/pricing/) · [Stripe US pricing](https://stripe.com/pricing)

## Phase 1 checklist

- [x] Establish additive site entry points and roadmap.
- [x] Start the deterministic evidence and scoring contract with unit tests.
- [x] Implement email OTP, owner workspace onboarding, authorization, draft editing and RLS. See the [development setup](portal-development.md).
- [x] Verify email-code sign-in and a saved draft in the dedicated KK development environment. The owner confirmed both through the local portal using hosted Supabase.
- [x] Verify hosted database isolation with two synthetic authenticated identities. The transaction covered workspace, draft and project reads, draft edits and submission, and rolled back all fixtures.
- [ ] Verify isolation through the portal and Storage API with two independently signed-in accounts.
- [x] Implement saved-draft review, submission and atomic project creation. Enable only after the database migration is applied.
- [x] Verify submission in the dedicated KK development environment. A synthetic request saved through the portal reached intake review.
- [x] Implement optional private PDF attachments for saved drafts, with tenant-scoped downloads and draft removal.
- [x] Apply the Storage migration and verify the bucket is private in the KK development project.
- [x] Verify a synthetic PDF uploads in the hosted development project.
- [x] Verify signed-in PDF download in the hosted development project. The owner confirmed it in the portal.
- [x] Verify hosted Storage row-level isolation with two synthetic authenticated identities. The attachment metadata fixture was rolled back.
- [ ] Establish document retention, access review, malware scanning and customer data terms before inviting businesses to share confidential files.
- [x] Implement scope-approved $199 sandbox checkout and payment confirmation.
- [x] Apply the checkout migration to KK development and verify an unpaid $199 order for the synthetic submission.
- [ ] Configure KK Stripe sandbox credentials and verify a test card payment through the portal.
- [ ] Enforce payment entitlement before a research task can start.
- [ ] Implement durable director, discovery, risk and QA stages with restart recovery and cost controls.
- [ ] Validate actual supplier research from approved sources in staging.
- [x] Build a manually researched sample report with five catalog candidates, evidence coverage and CSV export.
- [ ] Implement per-project reports, revisions, approval, delivery and notifications.
- [ ] Implement admin authorization, task controls, cost views and audit history.
- [ ] Exercise Stripe sandbox duplicate, delayed, invalid and unpaid events.
- [ ] Run cross-tenant, restart/retry, report/export and existing SEO end-to-end checks.
- [ ] Add retention and deletion workflows, operational monitoring and an approved launch checklist.

## Independence, security and owner decisions

Use only KK-controlled accounts, infrastructure and approved public or licensed sources. Require an intake attestation for rights to submitted data. Prohibit employer records, pricing, contracts, intellectual property, credentials and nonpublic relationships. Support an exclusion policy reviewed by the owner. Customers retain final supplier qualification and commercial decisions. Supplier discovery has no outreach, order, contract or selection capability. Public sources and uploaded materials are untrusted. Keep files, prices and identifiers within the organization and out of provider payloads unless explicitly authorized under reviewed terms.

Owner decisions before enabling real service include the preview and production account owners, permitted research licenses and model data handling, retention and deletion periods, exclusions, reviewer and escalation ownership, pricing/refund terms, and counsel review of privacy and service disclosures. Reserve approval for production deployment, destructive changes and paid commitments. Existing billing and customer metrics are absent from the repository. Establish baselines from real events once enabled.
