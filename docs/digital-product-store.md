# Digital product store

The store lives on `feature/digital-product-store`, branched from the KK Procurement marketing site's `main`. The portal's Stripe, Supabase and fulfillment settings are independent.

## Sandbox setup

1. Configure the existing public site's Sanity variables and the server-only variables listed below in your local `.env.local`. Use the authorized test project settings. The storefront schema was already installed in the existing KK Procurement project. Apply `supabase/schema/digital-product-store.sql` only when provisioning a database without those objects. Leave the table inaccessible to anonymous and authenticated customer roles.
2. Configure a verified Resend sender. Use a dedicated Stripe test key and a webhook at `/api/store/webhook` for `checkout.session.completed`, `charge.refunded` and `charge.dispute.created`. For localhost, forward those events with Stripe CLI and use its endpoint signing secret. Give the store a stable HTTPS origin in staging or a localhost HTTP origin, and generate a stable random link secret (for example with `openssl rand -hex 32`).
3. Enable `KK_STORE_ENABLED` after confirming the private order ledger, email and four bundled private ZIP archives are present. Set variables before building. Stripe live keys and live-mode webhook events are rejected.
4. Test all three launch amounts and one-time card checkout, a declined card, canceled checkout, absent/corrupt signature, webhook retry, emailed link on a second browser, a missing or altered token, an expired order, and download revocation after a full refund. Make a purchase from the free calculator link and confirm the order has the `free-calculator` source.

Purchase grants use an HttpOnly checkout cookie in the original browser or a bearer link sent by email. The email token is placed in a URL fragment and sent only to same-origin order APIs. Orders expire 30 days after fulfillment. Support can locate an order by its Stripe Checkout session reference. Refunds and disputes revoke future downloads. Rotate the link secret only if existing email links can be invalidated.

## Analytics

Vercel custom events `store_product_view`, `store_product_cta` and `store_checkout_started` capture merchandising and funnel interactions. The calculator's product link supplies the source tag. Same-tab browsing retains that source through checkout, including when the shopper chooses the bundle. The order ledger is the purchase event stream, with one row per Stripe Checkout session. It includes product, paid amount, source and revocation state. Avoid generating another purchase event from the browser confirmation page.

```sql
select product_slug, source, count(*) as purchases,
       sum(amount_cents) as gross_cents,
       sum(case when revoked_at is null then amount_cents else 0 end) as access_active_cents
from public.digital_product_order_status
where paid_at >= date_trunc('month', now())
group by product_slug, source
order by product_slug, source;
```

Access-active cents exclude revoked orders. Use Stripe for actual refunds, disputes, fees, and net payout reconciliation.

## New laptop setup

Check out `feature/digital-product-store` in a separate worktree. Install dependencies with `npm ci`. Extract the encrypted handoff ZIP from the repository root so its `private/products/` directory is restored. These files are ignored by Git. Keep the ZIP and its passphrase separate.

Enter the Sanity project and dataset settings and retrieve test credentials from your approved secrets store. The configuration names below are placeholders. The storefront starts with payments disabled.

```dotenv
# Copy to your local environment and use dedicated sandbox resources.
KK_STORE_ENABLED=false
KK_STORE_ORIGIN=http://localhost:3000
KK_STORE_STRIPE_TEST_KEY=
KK_STORE_STRIPE_WEBHOOK_SECRET=
KK_STORE_SUPABASE_URL=
KK_STORE_SUPABASE_SECRET=
KK_STORE_LINK_SECRET=
KK_STORE_EMAIL_FROM=
RESEND_API_KEY=
```

Start the local preview with `npm run dev`. The three standalone product pages show planned pricing and a contact CTA. The $199 Sourcing Report belongs to separate portal work and is outside this branch. Before any release, review the feature diff against current main on the new laptop, run a fresh build, and finish live checkout and per-product fulfillment verification. Keep outreach and deployment on hold until approved.

## Product files

The release ZIPs are served by an access-controlled route from `private/products`. Public product images are dashboard renders of the fictional workbooks. Rebuild the Excel files using the Codex spreadsheet runtime's `@oai/artifact-tool` and `scripts/build-products.mjs`, then run `scripts/package-products.py` using Python with ReportLab from the repository root. Review Excel recalc, the PDF guides, the ZIP contents, and the product screenshots before replacing a release.

## Release approval

The current build is test-only. Approve the one-entity internal-use license and support-reviewed refund policy. Before accepting live orders, confirm sales tax configuration, retention, receipt sender, live Stripe credentials, durable delivery monitoring, and production deployment. Keep the independent portal's credentials and event destination separate.

## Standalone product preview

Preview the three individual workbook pages directly at their existing product URLs. The global navigation and footer omit Products. The former catalog URL redirects to Tools. Each page can be discovered through the sitemap and relevant articles, services, or tool pages. The pages show planned pricing and link to the existing contact form.

The bundle remains in the internal catalog for existing order lookups. Its page and new checkout sessions are excluded from this launch. For future products, add the standalone catalog entry, worksheet preview, ZIP and relevant contextual links. Verify checkout and fulfillment for that product before enabling its purchase button or promoting it.
