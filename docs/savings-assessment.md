# Procurement Savings Assessment sandbox

Use fictional data only. The $299 assessment is separate from the $199 Sourcing Report. Staff approval ends the exercise. No payment session, supplier contact, notification, or report delivery is created.

## Local setup

1. Use a disposable local Supabase instance with the repository migrations, including 20261220160000_savings_assessment.sql. Never target the KK production database. Use a numeric port on http://127.0.0.1 or http://localhost.
2. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and KK_PROCUREMENT_SUPABASE_SECRET_KEY for that instance only. Set KK_PROCUREMENT_PORTAL_ENABLED, KK_PROCUREMENT_SUBMISSION_ENABLED and KK_SAVINGS_SANDBOX to true. Set KK_PROCUREMENT_STAFF_USER_IDS to a separate local staff user's UUID. Leave Stripe off.
3. Run `npm run dev -- --webpack --hostname 127.0.0.1 --port 3786`. Open /procurement-savings-assessment. Verify that the furniture sample opens and start from an owner workspace.

## Review exercise

- Choose Savings Assessment. Enter 6–12 consecutive months, a purchasing objective and any constraints. Use the four built-in example rows. They represent $348,000 of the sample company's $2 million in purchases. Check two categories and four supplier codes.
- CSV input accepts 1–1,000 rows, up to 150,000 characters. Use short coded labels, positive whole quantities and positive USD unit prices with up to two decimals. The browser reads the file locally. Saving persists the normalized rows and brief in the database.
- Save, review, confirm and submit. Try the owner URL from a second customer account and check that the staff queue is inaccessible.
- From /portal/staff/savings request clarification about comparable units or freight. The buyer should see the note, revise and resubmit. Approve with a customer-visible scope note. Check that the approved record is locked and the next draft starts blank.
- Run the procurement tests for parser and database access checks. Before release, review data handling and retention, test hosted authentication and workspace creation, and separately implement and verify assessment checkout, refunds and private delivery. Do not enable sales by changing the sandbox flag.
