# Supplier Discovery Report · manual launch

## Before accepting briefs

Confirm the Vercel domain assignment and deployment commit, the owner-approved production Supabase reference and all migrations through 20261214120000. Check email signup and confirmation, SMTP delivery to two controlled external inboxes, and the production Site URL and redirect allowlist. Keep numeric codes via {{ .Token }} available for signup and email sign-in. Returning customers can also use their password with email or username. The portal verifies it in place.

Rebuild with the production public URL and publishable key, separate server secret, portal and submission flags, and confirmed staff UUID allowlist. Leave both checkout flags and RFQ sending off. The live webhook also requires the canonical HTTPS live checkout origin and both live Stripe secrets. A 404 can indicate incomplete configuration. Missing or invalid signatures should return 400. Require a Stripe-signed delivery and verify the corresponding result before claiming end-to-end success.

## Unpaid scope approval

On a database already running intake review (20261212120000), apply only `supabase/migrations/20261214120000_payment_window.sql` before deploying this version. Existing orders retain the original 20-hour start deadline. The existing KK project has manually installed objects. Check the schema before applying changes and avoid replaying the old scripts. Deploy the matching code after the migration. For rollback disable checkout first. Older app versions ignore renewed deadlines. Preserve the review log and reconcile outstanding Stripe sessions before enabling checkout again.

1. Open **Staff dashboard → Review intake and unpaid orders** at `/portal/staff/intake`. Check the workspace, request ID and submitted brief. Only submitted requests appear. Treat any request labeled synthetic or sandbox as test data.
2. Choose **Request clarification** to post a customer-visible question. Notify the customer manually and log that contact. They can open the submitted request and answer without changing the original brief. Wait for their reply before approving. Recheck the conversation after any concurrent update.
3. Agree product, must-haves, volume, geography, exclusions and evidence gaps with the customer. Confirm the one-time $199 fee, estimated delivery 3–5 business days after scope approval, full refund for a completed search with no viable leads, and separate agreement for outreach, quotes, samples, audits and negotiations.
4. Use **Approve scope** only when ready. Paste the complete agreed scope including clarified requirements, confirm and submit. This creates one unpaid order and records the reviewer and time. The system sends no email and makes no charge. The initial checkout window lasts seven days (168 hours) from approval, even with payments disabled. Hold real approvals until checkout is available.
5. Open **Awaiting payment** and verify the workspace and recipient. Copy the payment message and send it manually. Never send a sandbox message. Log contact and the deadline (GMT). The deadline is for starting checkout. Count Monday through Friday in Eastern time, with the first business day after scope approval as day one. Payment and checkout extensions do not restart the delivery estimate. Start research only after payment confirmation. If a delay puts the estimate at risk, contact the customer to agree on a revised date and record it before proceeding. Stripe may still accept an already-open session until it expires.
6. After expiry confirm the original scope still applies with the customer. If it changed, request a new brief. Otherwise check the confirmation box and select **Reopen checkout for seven days**. Recheck the deadline and notify the customer. The original approval stays intact. Each renewal records the reviewer, time and old and new deadlines in `report_window_reviews`.
7. For an existing session, renewal requires Stripe to confirm it expired unpaid. An open session can still settle. For a completed session awaiting confirmation, reconcile Stripe and webhook delivery before further action. Never mark it paid manually. Within an active window, customers can restart expired unpaid Stripe sessions from the same order.

## Release checks

Test with a synthetic brief and two separate customer accounts. Confirm the owner can reply, another customer cannot read or post, and the staff queue excludes drafts. Verify a pending question blocks approval. After approval, confirm one unpaid order, no Stripe session and no payment button when checkout is disabled. Verify payment handoff only in an isolated Stripe sandbox. Check that paid orders leave the intake queue and appear under paid fulfillment. Keep live checkout and supplier sends disabled.

## Fulfillment

After verified payment the assigned operator starts work in /portal/staff. Log research minutes, dated sources, evidence gaps, review minutes, customer updates and next due date against the private order. A reviewer checks each must-have and the branded PDF before publishing. Verify owner download and deny a second account.

If no leads appear viable, complete the agreed search beyond the library, document exclusions, and resolve missing information before deciding. A viable lead has evidence for the must-haves with unknowns flagged. For zero viable leads hold publication, summarize the search for the buyer and obtain refund approval. Have a second reviewer check order, original payment and amount. An authorized operator issues the full $199 in Stripe to the original method only after explicit authorization. Record refund ID and verify success and blocked downloads before confirming. Partial refunds preserve delivered PDF access.
