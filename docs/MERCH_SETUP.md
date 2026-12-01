# Merch store: setup and operations

Status: implemented locally; LIVE PAYMENTS DISABLED. No services were purchased,
accounts created, website deployed, migrations run remotely, or real charges made.

## Repository audit and architecture

Existing stack: React 19 / Vite 8, React Router, Redux Toolkit Query, Supabase JS,
plain component CSS, GSAP, GitHub -> Vercel. Supabase already serves bagGames,
bagNews and bagMerch. Existing /merch and /merch/:slug pages were display-only.
The existing header already contains Merch. No framework migration is needed.

The new store uses the existing React routes and fonts (Anton / Inter), a single
Vercel Node function at /api/merch, the existing Supabase SDK and PostgreSQL.
No new production packages or admin application are required. Existing bagMerch
rows are NOT automatically trusted for checkout: normalized merch_products and
merch_variants become the authoritative store catalog. Other site data is untouched.
Re-enter approved product data into the new tables before launch.

The router referenced a missing SiteMapPage module; a small sitemap page now
supplies that existing route. The public Supabase client also now fails gracefully
when its public credentials have not been configured.

## Costs and hosting decision (official pages checked 1 December 2026)

| Service | Expected cost at this volume | Conditions |
| --- | --- | --- |
| Vercel | Pro starts at USD 20/month, plus tax / usage / extra seats | Hobby is personal, non-commercial; actual account plan cannot be inferred from the repository. Check Billing. No upgrade performed. |
| Supabase | USD 0/month within Free quotas | 500 MB database; projects can pause after a week of inactivity. Monitor availability, export private backups, and evaluate a paid plan only if operational needs require it. |
| Razorpay | Standard advertised fee 2% + applicable GST on provider fee | Confirm your activated account's actual rate and payment method exceptions. This is NOT a GST calculation on your merchandise. |
| Resend | USD 0/month | Free: 3,000 emails/month, 100/day; two per paid order. Verify sending domain. |
| Domain | Existing renewal | No new domain needed. |
| Packing / Delhivery | Per shipment, configured separately | Set a shipping fee after checking actual cost and PIN serviceability. |
| Scheduler | No separate paid service needed | Supabase Cron + pg_net can call the maintenance endpoint. Verify current project quotas. |

Practical zero-fixed-hosting alternative: Netlify Free allows commercial projects
within plan limits. Migration is NOT performed or approved. The React build can
stay; the Node endpoint needs a Netlify Functions adapter, routing and raw-body /
webhook regression tests before a switch. Do not point DNS at an untested port.
Remaining on Vercel is the smallest technical change; Pro has a monthly cost.
A real launch on Vercel Hobby is not an acceptable cost-saving shortcut.

Official references:
- https://vercel.com/pricing
- https://vercel.com/docs/limits/fair-use-guidelines
- https://www.netlify.com/platform/
- https://supabase.com/pricing
- https://razorpay.com/pricing/
- https://resend.com/pricing

## 1. Database onboarding

1. Sign into the Supabase project already used by this website. Confirm you own
   it and have permission to add tables; make a private backup first. Turn on MFA.
   Use a separate Free project for payment testing if practical.
2. In SQL Editor, run supabase/migrations/202612010001_merch.sql ONCE. It is an
   atomic transaction and creates only merch_* objects; no legacy table changes.
3. In Project Settings / API, obtain the project URL and server service_role key.
   Put them into SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the host. Never
   put service_role in a VITE_ variable, browser code, screenshots or git.
4. Keep the existing VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for
   public website content. Do NOT give anonymous users policies on merch tables.
   RLS and explicit grants block anonymous AND ordinary authenticated access.
   Server RPCs are service-only; the browser receives a sanitized catalog API.
5. Table Editor: merch_products holds names, slugs, descriptions, images and
   status. merch_variants holds size, colour, price (integer PAISE), stock
   (physical unsold units). Null price / stock mean unconfigured, not free.
6. Enter ACTUAL per-size stock and approved prices. Keep the cap sold_out. Leave
   a product coming_soon until ready; set active only after all details are checked.
   Add future designs as new products and sizes/colours as new variants.
7. In merch_settings, enter shipping in integer PAISE (zero only if you decide
   shipping is free). Keep enabled=false until test setup is complete.
8. Replace public/merch-*.svg with real images or update image URLs in the product
   rows. Replace the supplier measurement placeholder in ShopPage.jsx.

Before editing physical stock or prices, disable merch_settings.enabled and
MERCH_CHECKOUT_ENABLED, wait for active reservations to expire and reconcile
payments. Do not casually edit stock while buyers are checking out.

## 2. Razorpay onboarding (test first)

1. Create your Razorpay account. Select the truthful eligible individual /
   unregistered-business category offered to you. Do not invent a company or
   GSTIN. Complete the dashboard's current KYC and bank verification requirements;
   Razorpay / banking-partner approval is required and is not guaranteed.
   See https://razorpay.com/docs/payments/business-types-kyc-documents/.
2. Switch the dashboard to Test Mode. Generate API keys in account settings.
   Set RAZORPAY_MODE=test, RAZORPAY_KEY_ID=rzp_test_..., RAZORPAY_KEY_SECRET=...
   on a separate test deployment. Use a SEPARATE TEST DATABASE so tests cannot
   reserve live stock or send fake live order confirmations.
3. Set payment capture to automatic capture. The app never confirms an
   authorization alone; payment must be captured, amount/currency must match.
4. Add a Test Mode webhook:
   https://YOUR-TEST-DEPLOYMENT/api/merch?action=webhook
   Subscribe to payment.captured, order.paid and payment.failed. Failure events
   are deliberately acknowledged without releasing a still-retryable order;
   the reservation expires automatically. Create a strong webhook secret and
   set RAZORPAY_WEBHOOK_SECRET to exactly that value. Keep old secrets available
   until old webhook retries are resolved when rotating.
5. Configure ALL server variables in .env.example. Generate independent random
   MERCH_RATE_SECRET and CRON_SECRET (e.g. node -e
   "console.log(require('crypto').randomBytes(32).toString('hex'))").
   Set STORE_ORIGIN to the EXACT origin, with https, no trailing slash. Preview
   URLs need their own origin. No wildcard CORS is enabled.
6. After email + scheduler setup, set MERCH_CHECKOUT_ENABLED=true and set
   merch_settings.enabled=true on TEST ONLY. All three approval flags stay false;
   they are required for live mode, not test mode. The storefront shows a test banner.
7. Use the documented Razorpay TEST payment methods, never real payment details:
   https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
   https://razorpay.com/docs/webhooks/validate-test/
8. Verify success, failure/retry, closing Checkout, resuming the same provider
   order, duplicate webhooks, dropped browser callback, expired reservation and
   late capture. Check SQL stock, orders and outbox after each scenario.

No raw card data is accepted by our endpoint. Only Razorpay identifiers/signatures
reach it. Callback HMAC uses the stored provider order ID; webhook HMAC covers
raw bytes. Captured state is fetched from Razorpay before database confirmation.

## 3. Transactional email

1. Create a Resend Free account. Add and verify a sending domain/subdomain using
   the SPF/DKIM DNS records Resend supplies. Do not replace unrelated DNS records.
2. Generate an API key; set RESEND_API_KEY, MERCH_FROM_EMAIL (verified sender)
   and MERCH_OWNER_EMAIL (your fulfilment inbox). Never use a customer's address
   as the sender. Test real delivery to both customer and owner inboxes.
3. A database outbox is inserted atomically when payment is recorded. Delivery
   has a lease, retry count and stable Resend idempotency key. An email outage
   does not undo a paid order or erase its address.
4. Monitor merch_outbox: sent_at=null means not yet confirmed as sent. The job
   retries leased failures up to 12 attempts within 23 hours. After that, REVIEW
   MANUALLY in Resend before resending, because provider idempotency has a finite
   retention window. Do not blindly clear sent_at or reset attempts.
5. paid_review sends explicitly labelled review emails, never a false confirmed
   order. Owner must resolve/refund unfulfillable late payments.

## 4. Mandatory maintenance schedule

Configure this before enabling checkout. Expiration also runs on catalog,
reservation, verification and status requests, so an expired hold stops consuming
stock even if the scheduler is briefly down. Background reconciliation and email
retry still need the job; do not rely solely on browser callbacks.

Use Supabase Dashboard > Integrations to enable Cron (pg_cron), pg_net and Vault.
Store the exact deployment origin and CRON_SECRET as Vault secrets named
merch_origin and merch_cron_secret. Never commit the values to SQL or source.
In SQL Editor, after creating those secrets, schedule:

```sql
select cron.schedule('merch-maintenance', '*/5 * * * *', $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name='merch_origin') || '/api/merch?action=jobs',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name='merch_cron_secret')),
    timeout_milliseconds := 60000
  );
$$);
```

Check cron.job_run_details AND net._http_response for successful HTTP responses;
pg_net scheduling success alone is not proof of an HTTP success. Run the endpoint
once with Authorization: Bearer <CRON_SECRET> from a trusted server/terminal and
check the response before scheduling. Never put this secret into a public URL.
The worker reconciles three recent orders per run (last-checked order first) and
two emails per run, suitable for the small launch stock. Monitor queue age; raise
batching/worker capacity with regression tests if the store grows materially.
Recent orders are reconciled for six days; webhook retries remain primary.
Do not run overlapping external job schedulers unnecessarily.

## 5. Owner fulfilment (no custom admin dashboard)

Use Supabase Dashboard > Table Editor > merch_orders. Filter status=paid;
paid_review needs intervention and MUST NOT be shipped as a confirmed order.

- number is the human order number: prefix BAG- when speaking to customers.
- customer contains name, email, phone, address1, address2, city, state and pin.
- items contains the immutable product/variant/quantity/unit-price snapshot.
- subtotal / shipping / total are paise. Razorpay IDs and paid_at are retained.
- Change fulfilment: Pending -> Packed -> Shipped -> Delivered.
- When Shipped, enter courier and tracking in the same update. Shipping requires
  both. Tracking is visible to the customer through their private order token;
  notify the customer manually for dispatch in Phase 1.
- Cancelled is an operational label and does NOT refund a payment or restock.
  Process refunds manually in Razorpay; verify completion, enter refund_reference,
  then mark status=refunded and fulfilment=Refunded. Do not falsify refund state.
- Reconcile refunds/cancellations and restock only once, after checking whether
  an item shipped / returned and whether it is saleable. Pause checkout first.
- Do not delete products/variants referenced by sales. Retire with sold_out.
- Keep database exports private, access-controlled and on a defined retention
  schedule. Emails are a convenience, never the source of truth.

Reservation behavior: 15-minute holds. Failed payment attempts can retry the same
Razorpay order while reserved. Abandoned holds expire. Payment confirmation is
serialized in PostgreSQL and decrements physical stock exactly once. A late paid
order rechecks available stock; if another reservation owns the last piece it is
paid_review, consumes no stock and needs a manual refund/resolution. There is no
automatic refund job. Do not pack a paid_review order without resolving stock.

Ambiguous Razorpay order-creation network failures: the internal order is marked
creating:<UUID> before the external call so repeated requests cannot create a
second provider order. If the provider created one but the mapping save failed,
a captured webhook can recover it from its receipt. Otherwise review the Razorpay
Dashboard by receipt UUID; never clear the sentinel and retry blindly. The hold
expires and any late payment follows the same stock-review rules.

## 6. Policies / tax / business decisions

Draft pages live at /merch/policies/privacy, /terms, /shipping, /refunds, /contact.
Edit src/merch/policies.js: legal seller name/address, contact details, return
address, timelines, exchange/cancellation rules, retention and privacy process.
Replace every bracketed placeholder and the DRAFT presentation before launch.
Obtain appropriate legal/tax advice for your actual seller and transactions; the
application does not decide registration obligations or add GST to merchandise.
Confirm PIN code serviceability and your shipping charge before opening sales.
Live approval flags are operational attestations, not proof of legal eligibility.

## 7. Local checks and deployment

Requires Node 24 (HTTP tests use Node module hooks) and npm.

```text
npm ci
npm test
npm run lint
npm run build
npm run dev
```

Vite dev serves the storefront but does not serve Vercel /api functions. It will
show the safe preview if the API is absent. For end-to-end test-mode checkout use
a Vercel preview deployment with the matching STORE_ORIGIN, or Vercel CLI dev
with variables configured locally (do not commit .env). In production Vercel
builds with npm run build, output dist; filesystem routing preserves /api before
SPA fallback. Check /merch and nested policy/product links after deployment.

Database race suite: create a disposable Supabase test project, run the migration,
and set TEST_SUPABASE_URL, TEST_SUPABASE_SERVICE_ROLE_KEY,
TEST_SUPABASE_ANON_KEY, TEST_DB_ALLOW_WRITES=true in your test shell. Do not use
the production database. npm test then runs the integration suite rather than
skipping it. Fixtures use synthetic 100-paise prices and one unit exclusively
inside the test project; they are not business inventory/pricing decisions.

Implementation-session checks:
- 10 credential-free core/HTTP tests passed (one database suite skipped).
- Database race/expiry/duplicate capture/RLS integration suite provided, NOT run:
  no disposable database credentials available.
- node --check api/merch.js and server/merch-core.js passed.
- Changed JSX parsed successfully with Babel; git diff --check passed.
- npm ci failed: restricted environment cannot resolve registry.npmjs.org;
  offline cache lacks required versions. Build/lint therefore could not execute
  (vite/eslint unavailable). Run the commands above before merging/deploying.
- Razorpay sandbox, real email delivery and browser responsive/accessibility
  validation remain unverified. No claim of end-to-end readiness is made.

## 8. Exact live launch gates

1. Finish database, test keys, verified email domain and authenticated cron setup.
2. Run build/lint/tests and the disposable DB suite; complete browser + Razorpay
   test-mode scenarios on mobile and desktop. Verify unauthorized DB reads fail.
3. Set actual prices, per-size stock, shipping fee, real photos and measurements.
4. Complete policy drafts, seller/contact/return details and tax review.
5. Confirm Razorpay approval and commercial-compliant hosting plan. Do not launch
   commerce on Hobby. Choose/approve the hosting cost or a separately tested port.
6. Use a clean live database / clean approved catalog; do not carry fake test
   orders into fulfilment. Point server variables at the matching database.
7. Add a separate LIVE webhook with live secret and the final domain. Set live
   API keys and RAZORPAY_MODE=live. Verify exact STORE_ORIGIN and sender settings.
8. Set MERCH_PROVIDER_APPROVED, MERCH_LEGAL_APPROVED, MERCH_HOSTING_APPROVED=true
   only after each real requirement is satisfied. Enable MERCH_CHECKOUT_ENABLED
   and merch_settings.enabled. Redeploy environment changes and confirm catalog
   enabled state. No real payment should be made by an agent without permission.
9. Monitor Razorpay captured payments vs paid/paid_review orders, outbox delivery,
   job responses, stock and service availability during the first sales.
10. Emergency stop: set MERCH_CHECKOUT_ENABLED=false and redeploy, and set
    merch_settings.enabled=false immediately. Keep webhooks / jobs running to
    reconcile already-created payments. Never disable verification to stop sales.

## Storefront-only review (default)

The default `/merch` page uses `StorePreview.jsx` and local display-only products.
It makes no store API requests and loads no Razorpay script. No backend accounts,
migrations, keys, emails or inventory configuration are needed for this review.
`/shop` remains a compatibility alias; product and draft policy routes are preserved.

Leave `VITE_MERCH_PREVIEW_ONLY` and `MERCH_PREVIEW_ONLY` unset or set to `true`.
The UI and server independently default to preview mode. Future checkout testing
requires explicitly setting BOTH to `false`, plus the existing checkout gates.
Never set those flags merely to review the layout. Prices and stock remain unset;
illustrations and the preview notice are clearly identified.
