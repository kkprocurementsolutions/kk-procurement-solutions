# Procurement Savings Assessment sandbox

Use fictional data only. The $299 assessment is separate from the $199 Sourcing Report. Without test settings, staff approval ends the exercise. There is no live checkout, supplier contact, or email.

## Local setup

1. Use a disposable local Supabase instance with the repository migrations, including all three savings migrations. Never target the KK production database. Use a numeric port on http://127.0.0.1 or http://localhost.
2. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and KK_PROCUREMENT_SUPABASE_SECRET_KEY for that instance only. Set KK_PROCUREMENT_PORTAL_ENABLED, KK_PROCUREMENT_SUBMISSION_ENABLED and KK_SAVINGS_SANDBOX to true. Set KK_PROCUREMENT_STAFF_USER_IDS to a separate local staff user's UUID. Leave Stripe off.
3. Run `npm run dev -- --webpack --hostname 127.0.0.1 --port 3786`. Open /procurement-savings-assessment. Verify that the furniture sample opens and start from an owner workspace.

## Review exercise

- Choose Savings Assessment. Enter 6–12 consecutive months, a purchasing objective and any constraints. Use the four built-in example rows. They represent $348,000 of the sample company's $2 million in purchases. Check two categories and four supplier codes.
- CSV input accepts 1–1,000 rows, up to 150,000 characters. Use short coded labels, positive whole quantities and positive USD unit prices with up to two decimals. The browser reads the file locally. Saving persists the normalized rows and brief in the database.
- Save, review, confirm and submit. Try the owner URL from a second customer account and check that the staff queue is inaccessible.
- From /portal/staff/savings request clarification about comparable units or freight. The buyer should see the note, revise and resubmit. Approve with a customer-visible scope note. Check that the approved record is locked and the next draft starts blank.
- Run the procurement tests for parser and database access checks. Before release, review data handling and retention, test hosted authentication and workspace creation, and verify Stripe checkout, refunds and private delivery. Do not enable sales by changing the sandbox flag.

## Optional Stripe test run

The local app also accepts the exact KK Procurement AI Sandbox Supabase URL (project wkwgaboghnoguwxjihxo). Verify existing migrations and roles before applying missing ones. Use only credentials from that sandbox. Vercel Production is always blocked.

Set KK_SAVINGS_TEST_ORIGIN to http://127.0.0.1:3786 and supply KK_SAVINGS_STRIPE_TEST_KEY through secure server settings. Only Stripe test secrets are accepted. Return to the approved assessment, open checkout and use Stripe test mode. A canceled open session can be resumed. An expired one requires a new sandbox assessment.

After the test payment, refresh the staff queue. Check the recipient, enter reviewed findings, and publish. Download the private PDF as the owner. Test a partial refund in the Stripe sandbox and then refund the remainder. Verify the original download URL returns 404 after the full refund. This prototype reads Stripe on demand, including on every download. Staff initiate refunds in Stripe. The optional webhook below records observations independently.

## Sandbox event verification

Apply 20261220180000_savings_test_events.sql in the isolated sandbox before enabling the listener. Set KK_SAVINGS_STRIPE_TEST_WEBHOOK_SECRET to the test listener’s signing secret. Forward checkout.session.completed, refund.created, refund.updated, refund.failed and charge.refunded to /api/procurement/savings-test-webhook on the local test origin. Never reuse the Sourcing Report destination or signing secret.

Create a fresh order. Older test PaymentIntents lack the new assessment metadata. Check that a signed payment creates one row, a replay creates no duplicate, and a $50 refund followed by $249 yields cumulative amounts of 5000 and 29900 cents. Deliver the completion again after refund. Access must stay revoked. The event table is an audit log. The portal still checks the current Stripe charge on every download. A 204 may mean an unrelated event was ignored. Confirm matching rows. A 503 indicates a retry is needed.

## Pilot decisions and release checks

- Pilot terms: one $299 PDF, 5–10 business days after approval and payment, full refund if KK cannot deliver the agreed assessment. No minimum savings guarantee. Confirm cancellation rights and correction requests before release.
- Staff should check item specifications, quantities, unit conversions, freight treatment and supplier capacity. Separate observed price differences from assumptions. Recalculate totals, remove double counting and specify a 90-day action plan. The public sample illustrates the full engagement. The private PDF contains the submitted totals, scope and staff-written findings.
- Check the recipient against the workspace and current order before manually sending any update. Drafts never send automatically. Keep supplier prices and download URLs out of email.
- Before live use, agree on data retention and deletion, test a signed Stripe delivery, verify the full return from Checkout in the same signed-in browser, verify staff pagination with multiple pages, and design a separate live order store and restricted credentials. The current code intentionally rejects production and live events.

## Sandbox verification at 73f4d9a

The local Next.js app used hosted KK Procurement AI Sandbox and Stripe sandbox Checkout. Stripe CLI forwarded the five configured event types to the local route. An unsigned request returned 400. The following seven deliveries returned 204 and matched Stripe event IDs, the checkout session or PaymentIntent, and the assessment in Supabase.

| Step | Events recorded | Owner PDF | Second customer PDF |
| --- | --- | --- | --- |
| $299 paid and staff published | checkout.session.completed | 200, private and no-store | 404 |
| $50 refunded | refund.created, charge.refunded, refund.updated | 200 | 404 |
| Remaining $249 refunded | refund.created, charge.refunded, refund.updated | 404 | 404 |

The published fictional PDF contained the $18,000 hinge and $12,000 carton opportunities. The portal displayed cumulative refunds of $50 and $299. A separate SDK-signed replay of the original completion after the full refund returned 204, left the seven rows unchanged, and did not restore access.

The checkout browser and the signed-in buyer session were separate. The shared browser blocked inspection of the return page. Verify a same-session return and direct HTTPS delivery to a deployed test destination before release. No refund.failed event occurred in this run.

## Hosted rehearsal

Use a dedicated staging deployment with sandbox credentials only. Keep the KK site's deployment protection intact. A redirect to Vercel sign-in for the webhook POST means Stripe cannot reach the application. Do not embed access credentials in a webhook URL.

- Use the Preview target and the verified KK AI Sandbox database. Set KK_SAVINGS_TEST_ORIGIN to the exact HTTPS origin of VERCEL_BRANCH_URL or VERCEL_URL, without a trailing slash. Use this same host throughout the buyer session. Scope keys to staging and do not inherit production environment variables.
- Keep portal pages authenticated. Only the signed webhook needs public machine access. Configure a separate Stripe sandbox destination with its own secret and the five event types above. Require a 400 on unsigned POST, then a 204 **and** a matching event row on genuine delivery.
- Start a fresh approved assessment. Cancel once, resume the same session, pay with a test card and verify the browser returns to the specific assessment without losing sign-in. Return query parameters control navigation only. Payment must still be verified server-side. Sessions issued against an old return URL cannot be resumed on another host.
- Confirm partial and full refunds, cross-customer isolation and duplicate delivery. Disable temporary destinations and remove staging credentials after the exercise.

Production requires a separate live order and event store, restricted credentials, independent enablement for checkout and webhook reconciliation, and a reviewed rollout. Do not point these sandbox tables or routes at live Stripe.
