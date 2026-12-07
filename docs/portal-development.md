# Customer portal development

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
