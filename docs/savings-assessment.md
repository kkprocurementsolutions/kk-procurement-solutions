# Procurement Savings Assessment sandbox

Use fictional data only. The $299 assessment is separate from the $199 Sourcing Report. Without test settings, staff approval ends the exercise. There is no live checkout, supplier contact, or email.

## Local setup

1. Use a disposable local Supabase instance with the repository migrations, including both savings migrations. Never target the KK production database. Use a numeric port on http://127.0.0.1 or http://localhost.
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

After the test payment, refresh the staff queue. Check the recipient, enter reviewed findings, and publish. Download the private PDF as the owner. Test a partial refund in the Stripe sandbox and then refund the remainder. Verify the original download URL returns 404 after the full refund. This prototype reads Stripe on demand, including on every download. It does not process webhooks or initiate refunds. A signed event pipeline, reconciliation, and production authorization remain separate launch work.
