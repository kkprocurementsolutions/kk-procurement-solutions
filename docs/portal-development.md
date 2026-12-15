# Customer portal development

See [manual launch and unpaid approval](manual-launch.md) for the operator procedure.

The portal is disabled until explicitly enabled in its deployment environment.

## Local Supabase

Start Docker and run `supabase start` from this checkout with Supabase CLI 3.5 or later. The included config starts a dedicated local database, applies the migrations, and captures both signup and sign-in codes in Mailpit at http://127.0.0.1:55324. Use disposable addresses such as `buyer-one@example.test` and `buyer-two@example.test`.

Use `http://127.0.0.1:55321` as the Supabase URL, and use the local publishable key from `supabase status`.

## Hosted development

Use a dedicated KK development project. Apply the additive tenant onboarding migration and enable email signups and confirmation. Set the Confirm sign up and Magic link or OTP templates to deliver a code using `{{ .Token }}`. Use approved test recipients. [Supabase email OTP setup](https://supabase.com/docs/guides/auth/auth-email-passwordless#with-otp)

## Next.js app

Add the following to the development app's `.env.local` alongside its existing Sanity settings.

```dotenv
KK_PROCUREMENT_PORTAL_ENABLED=true
NEXT_PUBLIC_SUPABASE_URL=https://<development-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<development-publishable-key>
```

Open `/portal?mode=signup` to test account creation. Verify the email code, create a company workspace, save a draft, and revisit it to edit it. Sign out and repeat with another address. Try the first user's workspace and draft URLs from the second session. Both should return 404. Use a local inbox or authorized test mailboxes for the email test.

Run `npm run test:procurement` on Node 22. The isolation test uses an embedded PostgreSQL runtime, applies the actual migration and runs queries under two authenticated identities and the anonymous role. It models the Supabase JWT helper interfaces. Test the hosted Auth, SMTP and Data API configuration separately before opening signup to customers.

Each verified account can create one owner workspace in this increment. The database creates the owner membership inline with organization creation. A separate portal root layout excludes public analytics and replay scripts from customer pages. Tenant grants cover draft reads, creation and editing. Invitations are a later increment.

## Request submission

Apply the submission migration in addition to the original onboarding migration before setting `KK_PROCUREMENT_SUBMISSION_ENABLED=true` in the app environment. Local Supabase applies both migrations when initialized. For an existing hosted project, verify the base schema before applying the additive submission migration.

Save a draft with a product name, description, annual volume and delivery location, then choose **Review saved draft**. Confirm authorization to share the details and submit. The database locks the request revision, records it as submitted, and creates one tenant-scoped project awaiting intake review in the same transaction. Submit retries reuse that project. The step does not start research or charge the customer.

## Private PDF attachments

Apply the private sourcing attachments migration before setting `KK_PROCUREMENT_ATTACHMENTS_ENABLED=true`. Use synthetic PDFs in development. The portal accepts optional PDFs up to 4 MiB on saved drafts. Owners can remove them while the request is a draft. Authorized workspace members download through a session-checked route. The private bucket has tenant- and request-scoped policies and a PDF MIME and size constraint. The portal additionally checks the PDF header. Provider calls and automated parsing are outside this path.

The current controls support development testing. Before inviting customers to submit confidential material, verify hosted isolation and download behavior, implement malware scanning and document retention and removal procedures, and finalize customer data terms. Keep the first sales step usable with a redacted brief.

## Sandbox checkout

Apply the sourcing test checkout migration in the KK development project before enabling the feature. Keep the public sample and request submission free. In the development SQL editor, the operator opens checkout by inserting one order for an approved project. Select the organization from the project so the IDs stay paired.

```sql
insert into public.procurement_report_orders (organization_id, project_id, approved_scope)
select organization_id, id, 'Operator-approved scope for a synthetic sourcing request'
from public.procurement_projects
where id = '<development-project-record-uuid>';
```

Configure the app server environment using a KK-owned Stripe sandbox and the KK development database. The Stripe key must start with `sk_test_`. Keep Stripe and Supabase secrets server-side.

```dotenv
KK_PROCUREMENT_TEST_CHECKOUT_ENABLED=true
KK_PROCUREMENT_CHECKOUT_ORIGIN=http://127.0.0.1:3786
KK_STRIPE_TEST_SECRET_KEY=<Stripe sandbox secret>
KK_STRIPE_TEST_WEBHOOK_SECRET=<Stripe test endpoint signing secret>
KK_PROCUREMENT_SUPABASE_SECRET_KEY=<Supabase development secret>
```

Forward the sandbox `checkout.session.completed` event to `/api/procurement/stripe-test-webhook` using the Stripe CLI or a reachable development endpoint. Return from Stripe to the review page and refresh if payment confirmation is pending. Use a synthetic request and Stripe test card details. The order is tied to one Checkout Session. The app reuses it while open and leaves expired-session recovery to the reviewer. Payment confirmation records sandbox entitlement and leaves research execution to a later increment. [Stripe fulfillment and webhook verification](https://docs.stripe.com/checkout/fulfillment)

## Report fulfillment

Apply the report fulfillment migration after the sandbox checkout migration. Existing and new paid orders start at **Queued**. The review page shows progress and gives the workspace owner a private, downloadable branded PDF report when it is delivered.

The sourcing operator advances the order in the KK development SQL Editor using its reviewed order ID. Start research with:

```sql
update public.procurement_report_orders
set fulfillment_status = 'in_progress'
where id = '<paid-order-id>'
  and paid_at is not null
  and fulfillment_status = 'queued'
returning id, fulfillment_status;
```

After reviewing the finished report, publish it in the same update that sets the delivery timestamp:

```sql
update public.procurement_report_orders
set fulfillment_status = 'delivered',
    report_text = $report$Replace with the reviewed customer report.$report$,
    report_delivered_at = now()
where id = '<paid-order-id>'
  and paid_at is not null
  and fulfillment_status = 'in_progress'
returning id, fulfillment_status, report_delivered_at;
```

Each update should return one row. Refresh the order review page as the owner to verify progress or delivery. Use a synthetic report in development.

### Staff dashboard

Apply `20261210162334_staff_report_fulfillment.sql` after the report fulfillment migration. The server uses the existing `KK_PROCUREMENT_SUPABASE_SECRET_KEY` and a separate staff allowlist. In Supabase Authentication → Users, copy the UUIDs of the confirmed accounts authorized to work across customer orders. Set their UUIDs as a comma-separated value in the server environment and reload the app.

```dotenv
KK_PROCUREMENT_STAFF_USER_IDS=<confirmed-staff-user-uuid>,<another-staff-user-uuid>
```

Staff sign in through the portal and open **Staff dashboard** from **Your workspaces**. On a paid order, select **Start work**, then paste the reviewed text and select **Publish report**. The dashboard updates the existing order and the workspace owner can read and download it from the review page. An empty allowlist disables staff access. Remove a UUID and reload the app to revoke that user’s dashboard access.

### Research drafts for paid orders

Apply `20261210164056_paid_order_research_drafts.sql` after the staff migration, then set `KK_PROCUREMENT_RESEARCH_DRAFTS_ENABLED=true` on the app server. For a paid queued order, **Start work and draft report** puts the order in progress and saves a staff-only draft. **Generate research draft** covers orders already in progress. The local catalog supplies preliminary enclosure leads where applicable and flags requests without matches for manual research. No external provider receives the request.

Review the draft, verify citations and supplier claims, and add missing evidence before selecting **Publish report**. The customer sees the reviewed text after publication. Simultaneous start or draft requests cannot overwrite the existing draft.

### Paid report review and proposed no-match policy

A paid report should give the buyer a decision-ready shortlist. Include an executive recommendation, the approved requirements, research coverage and exclusions, a side-by-side supplier comparison, supporting citations and review dates, commercial inputs, risks, and an RFQ plan. For each recommended option, cite evidence that it can plausibly meet the must-have requirements and identify any mandatory item still awaiting supplier confirmation. Label quoted, published and unknown values distinctly. Never substitute an estimate for a supplier quote.

The local catalog is a starting point. If it finds no matches, staff should finish the agreed research scope and record the sources checked and the reasons candidates were excluded. If an unresolved requirement is the obstacle, request clarification. Get customer approval before widening the scope or relaxing a must-have requirement.

Proposed launch policy. If a reviewer confirms that there are zero viable options after completing the agreed scope, stop publication and approve a full $199 refund. Give the customer a short summary of what was checked and why no viable shortlist could be delivered. A second staff member should verify the order, original payment and amount before issuing the refund in the correct Stripe environment. Record the Stripe refund ID and status, and confirm success before telling the customer the refund completed. Staff issue live refunds in Stripe. The webhook synchronizes refund status. [Stripe refund workflow](https://docs.stripe.com/refunds#issue-refunds)

### Procurement workflows

Apply `20261210175853_procurement_workflows.sql` after the research draft migration. Enable `KK_PROCUREMENT_SOURCING_WORKFLOWS_ENABLED=true` alongside `KK_PROCUREMENT_RESEARCH_DRAFTS_ENABLED=true`. Use **Run sourcing workflow** in the staff dashboard on a paid order. The four roles run in one request and store a private record on the order.

- **Procurement Director** records the approved scope and intake requirements, and stops incomplete requests before discovery.
- **Supplier Research** accepts staff-verified sources and optionally runs one bounded public web search. Configure the server-only `KK_TAVILY_API_KEY` from the Tavily dashboard. The sandbox uses one basic search per submission, capped at ten leads, and retains only result titles, links and internal verification notes. Staff enter and approve a public-only query. Customer intake, attachments and order IDs stay on the portal server. [Tavily Search API](https://docs.tavily.com/documentation/api-reference/endpoint/search)
- **Supplier Risk** separates search leads from staff-reviewed evidence and records qualification checks for each candidate. Staff verify the legal entity, factory site, capabilities and open commercial questions.
- **Quality Control** checks that publication still targets the current workflow, requires explicit staff review and requires a cited staff-verified source in the published text. It records the reviewer and approval time. A search-only or no-lead result needs reviewed evidence before publication.

Enter one verified source per line as `Supplier | https://supplier.example/factory | Verified observation`. Adding sources and rerunning replaces the unpublished draft. With no search key, staff can run all four roles using manually verified sources. The workflow leaves supplier outreach and refunds to separate processes.

### KK supplier evidence library

Apply `20261210184153_supplier_evidence_library.sql`, then enable `KK_PROCUREMENT_SUPPLIER_LIBRARY_ENABLED=true` alongside the two sourcing workflow flags. The migration seeds five public golf-cap sources. In **Staff dashboard → Supplier evidence library**, search by supplier, product, capability or country and save public observations with their source URL. Saving the same URL updates the evidence, reviewer and review date. Staff access uses the existing portal allowlist. Customer workspaces cannot query the library.

On a paid order, enter keywords such as `golf cap Vietnam` under **Search KK’s supplier library**. The workflow takes up to eight matches, preserves their original review dates and combines them with any evidence staff enter for that order. Staff screen the leads for the exact brief before approving publication. A search with no matches produces a review hold until staff add verified evidence. In library mode, the workflow makes no external search requests. Add only public and reusable supplier evidence. Keep customer specifications and confidential commercial terms in their respective projects.

### RFQ sending and response tracking

Apply `20261210193525_procurement_rfq_tracking.sql` and set `KK_PROCUREMENT_RFQ_ENABLED=true` with `KK_PROCUREMENT_RFQ_SEND_MODE=sandbox`. On a delivered order with Quality Control approval, select a cited supplier, fill in the supplier-facing brief and verified recipient, and save the draft. Approve that saved revision and explicitly choose **Simulate send**. Sandbox mode records the send and enables manual response entry without contacting a supplier.

Live mode requires a live paid order, `KK_PROCUREMENT_RFQ_SEND_MODE=live`, a verified `KK_PROCUREMENT_RFQ_FROM` sender, a monitored `KK_PROCUREMENT_RFQ_REPLY_TO` address, and the server-side `RESEND_API_KEY`. Staff record replies from that mailbox on the RFQ. The send action claims the approved record before dispatch and uses the RFQ ID as its provider idempotency key. Check the email provider for any record that remains in sending or send review before taking further delivery action. [Resend idempotency](https://resend.com/changelog/idempotency-keys)

### Live Supplier Discovery Report checkout

Deploy the portal and apply the live report checkout migration before enabling live orders. In the dedicated KK Procurement Solutions Stripe account, add a **live** webhook for the deployed HTTPS portal at `/api/procurement/stripe-live-webhook`. Select `checkout.session.completed`, `refund.created`, `refund.updated`, `refund.failed`, and `charge.refunded`.

Set these server-only variables in the production host. Enable the checkout switch after verifying the webhook configuration and publishing the customer terms.

```text
KK_PROCUREMENT_LIVE_CHECKOUT_ORIGIN=https://<deployed-portal-host>
KK_STRIPE_LIVE_SECRET_KEY=<KK live Stripe secret or restricted key>
KK_STRIPE_LIVE_WEBHOOK_SECRET=<live endpoint signing secret>
KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED=true
```

For a restricted key, grant Checkout Sessions write access and Refunds read access. Staff issue refunds separately in Stripe.

New approved orders use live checkout when the switch is on. Existing sessions retain their original Stripe mode. The live webhook can continue reconciling payments and refunds if the checkout switch is turned off. Keep Stripe email receipt settings separate from the portal confirmation.

To refund an order manually, open its payment in Stripe and issue the refund there. After Stripe delivers the event, the customer can refresh their order to see a pending or confirmed refund. A full refund closes report delivery and disables further PDF downloads. A confirmed partial refund displays the refunded amount and preserves access to any delivered report. The sandbox follows the same rules on the test endpoint when a refund originates in Stripe.

## Email or username sign-in

Apply `20261212170000_portal_login.sql` after the intake review migration. Supabase Auth owns password storage and session cookies remain HTTP-only. Keep the numeric code in both email templates. Account IDs, workspace ownership, and the staff allowlist remain unchanged.

- New customers verify their work email and set a password at `/portal?mode=signup`.
- Existing customers can set or reset their password at `/portal?mode=reset` with a fresh email code. Passwordless sign-in remains available at `/portal?mode=code`.
- Signed-in users can open **Sign-in settings** at `/portal/account` to choose a permanent optional username or change their password with email verification.
- The server resolves names to confirmed account emails. Email and username share ten password attempts per account in five minutes, including successful attempts. This limit applies to portal requests. Keep Supabase's own Auth protections enabled. Email code access remains available when throttled.
- Verify both password identifiers and code recovery with an owner-controlled test inbox. Never use production staff credentials for automated testing. Staff MFA is a separate rollout.

## Procurement Director sandbox

Use a separate development database and synthetic data only. Apply migrations through
`20261215120000_director_sandbox.sql` in order. The plan belongs to the existing paid order
and inherits its project and workspace. Customer roles cannot select the plan or the intake
view. The migration adds a trigger that protects enrolled orders even after flag changes.
Finish enrolled runs in the sandbox before disabling the feature.

Enable the portal and staff access as above, plus `KK_PROCUREMENT_RESEARCH_DRAFTS_ENABLED=true`,
`KK_PROCUREMENT_SOURCING_WORKFLOWS_ENABLED=true`, and `KK_PROCUREMENT_DIRECTOR_SANDBOX=true`.
The Director UI rejects Vercel Production and requires a paid Stripe test order without
a refund. Existing research runs without a plan remain on the previous workflow.
From /portal/staff choose Procurement Director on a new test order. Save the plan,
record answers to open questions, and approve before research. Staff perform each assignment.
The suggested plan and risk notes stay private. Include any verified findings needed by the
buyer in the reviewed report. Replacing a research run requires another risk review.
Quality review and publication remain explicit staff actions. A missing match does not
automatically authorize a refund. Commercial workflows are outside the discovery scope.

The ten-day target uses elapsed time from payment. Log staff minutes and direct USD expenses
manually, including any model expense. The log accepts 100 entries per sandbox order.
For optional AI suggestions, configure server-only KK_DIRECTOR_OPENAI_KEY and KK_DIRECTOR_MODEL
for an OpenAI Responses API model in the isolated sandbox. Without both, the local rules
remain available. Only submit a reviewed, fictional synopsis without identifiers, confidential
terms, or customer text. The request can incur charges. The model has no tools, sees no
database records, and cannot approve work. No automatic messages are sent.

Run `node --test tests/procurement-director.test.mjs` for an isolated PGlite exercise.
The golf-cap case assumes 10,000 embroidered caps per SKU and 40,000 annually, five simulated
sources, missing quality and certification details, and a fictional work log. It simulates
payment and provider output. It exercises the actual SQL migrations and workflow functions,
without hosted Stripe, Supabase, email, or model calls.
