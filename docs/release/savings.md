# Procurement Savings Assessment release review

**Hold sales.** Production intake and staff review require KK_SAVINGS_LIVE_INTAKE_ENABLED=true on the pinned KK production project and database. Leave it unset pending privacy review and activation approval. Order creation, publication and PDF routes remain sandbox-only. Setting a Stripe key does not enable sales.

## Customer terms for approval

For a one-time payment of $299 USD, KK reviews the purchases in your approved scope and delivers a private PDF with a spend breakdown, potential savings, assumptions to verify, and a 90-day action plan. Allow 5–10 business days after scope approval and payment. We may ask for clarification before approving your scope.

If we cannot deliver the agreed assessment, we will issue a full refund. A completed assessment may find no credible savings. That result alone does not qualify for a refund. Savings are estimates. Supplier outreach, negotiation, and implementation require a separate agreement.

Before release, mirror these terms at intake and checkout. Explain data retention and deletion, restrict submissions to authorized purchasing records, and remove fictional-data labels only from live screens. Require the promised scorecard and action plan in staff review. Assign a reviewer and a refund owner.

## Evidence and outstanding checks

The isolated staging build based on 113cb68 used a staging-specific host guard. A synthetic buyer submitted $348,000 in purchases, clarified scope, and paid $299 after approval. Direct Stripe delivery and same-browser return passed. The PDF preserved access at $50 refunded and denied the original link at $299 refunded. Seven events matched Stripe. The $30,000 opportunity was scripted example content. Cancellation and resume, failed refunds, and expired session replacement still need dedicated coverage.

1. Confirm the live Supabase project and inspect migrations, organization ownership, existing policies, and default grants. Review savings-live.sql outside the migration runner. Rehearse on a disposable clone first. Never run the sandbox migration set against production as a batch. Verify owner-only reads and service-only writes after installation.
2. Verify live intake and staff actions against savings_live_assessments after installation. Bind an immutable approved revision to each purchase. Add a separate checkout switch defaulting off, require owner and scope checks, and handle expired sessions without losing order history. Verify current Stripe state on publication and every private download. Fail closed on API errors.
3. Use a dedicated restricted KK key with Checkout Sessions write/read and Payment Intents and Charges read. Verify expanded latest charge access. Issue refunds manually in Stripe. Avoid refund write permission. Configure KK_SAVINGS_STRIPE_LIVE_KEY and KK_SAVINGS_STRIPE_LIVE_WEBHOOK_SECRET only in the verified project. Keep KK_SAVINGS_LIVE_WEBHOOK_ENABLED off pending database verification.
4. Proposed destination https://kk-procurement-solutions.com/api/procurement/savings-live-webhook accepts checkout.session.completed, refund.created, refund.updated, refund.failed, and charge.refunded. Verify rejection of unsigned requests and a signed delivery separately. Require a matching event row for an assessment, ignore unrelated products, and verify idempotent retries. Never infer payment from a redirect.
5. Require explicit activation approval. Pause new checkout independently of reconciliation and existing paid PDF access. Reconcile open sessions before disabling fulfillment. Preserve order history.

## Production metadata check

The KK dashboard project wugnlrrdohzuvcacrmhf contains auth.users and public.organizations with UUID id and owner_id, RLS enabled, create_owned_organization and read_organization policies, and authenticated SELECT. No public savings tables existed before installation. The standard supabase_migrations.schema_migrations relation was absent. Do not infer unapplied changes from missing history or replay the repository backlog. Review the standalone transaction against the current catalog. The standalone SQL from c8886b7 was subsequently applied once with a three-second local lock timeout. Do not reapply it.

A disposable PostgreSQL test confirmed owner visibility, second-user isolation, denial of private order and event reads, rejection of test session IDs, and prevention of updates after approval. Repeat with distinct real roles on an isolated production-shaped database before activation.

## Production installation

The [Supabase catalog audit](https://supabase.com/dashboard/project/wugnlrrdohzuvcacrmhf/sql/440a0b25-bbaa-4e3a-97e9-d0f49759c59c) confirmed all three tables were empty with RLS enabled. Anonymous access and authenticated direct writes were blocked. Only assessments had an authenticated SELECT policy, restricted to creator and workspace owner. The approval freeze trigger was enabled. Service-role update privileges covered 10 assessment columns, 3 publication columns on orders, and no event columns. The service role had no delete or truncate permission. This was a catalog check, not a production buyer simulation. No checkout or intake switch was changed.
