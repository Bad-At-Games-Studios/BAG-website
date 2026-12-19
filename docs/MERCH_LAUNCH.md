# Drop 001 release checklist

Local review uses npm install, then npm run dev and /merch. Preserve any review material outside node_modules before package installation. Vite alone shows the storefront with checkout closed. The same ShopPage renders test and production. The old design review and December setup notes are historical where they differ from this guide.

## Approvals before publishing

- [x] Approved prices. White tee ₹999 (99900 paise), cap ₹499 (49900 paise, Coming Soon), and India prepaid shipping ₹149 (14900 paise). Approved white stock S 2, M 0, L 0, XL 3, 2XL 1. All other stock is zero. Apply only to production after approval. Keep existing staging fixtures.
- [ ] The supplier chart is approved in inches. Confirm the shoulder definition, flat versus circumference measurement, sleeve opening and measurement tolerance. Confirm measurement methodology before public launch.

|Size|Chest|Length|Shoulder|Sleeve open|
|---|---:|---:|---:|---:|
|S|21|27.5|6.5|6.5|
|M|22|28.5|7|7|
|L|23|29.5|7.5|7.5|
|XL|24|30.5|8|7.75|
|2XL|25|31.5|8.5|8|

- [ ] Approve seller identity, business and returns addresses, monitored email and phone, support hours, privacy retention and rights process, invoicing and tax treatment, delivery estimates, cancellations, exchange eligibility, lost parcels, refunds and dispute terms. Complete src/merch/policies.js and remove the draft notice only after approval.
- [ ] Confirm courier pickup, packaging, PIN coverage and fallback courier. PIN format is checked. If delivery is restricted, configure MERCH_SERVICEABLE_PINS as comma-separated six-digit PINs. A valid PIN list is required for live checkout. Obtain tax and courier approval for each supported region.
- [ ] Approve commercial Vercel hosting, production branch, billing limits, backups and launch timing.

## Staging setup

For the remaining hosted Test Mode checks, follow the [isolated pre-production plan](MERCH_PREPRODUCTION.md).

1. In Supabase create a separate staging project. Enable owner MFA. In SQL Editor inspect applied schema and migration history first. For a fresh project execute 202612010001_merch.sql then 202612180001_fulfilment.sql once each, in that order. Stop on schema drift. Before production, back up and apply only missing migrations after owner approval. No production test fixtures.
2. Table Editor → merch_products → tee, retain slug oversized-t-shirt. Enter approved prices and actual stock in merch_variants, shipping in merch_settings. Enable only staged data for tests. Keep cap sold_out. For QA use synthetic inventory exclusively in staging. Campaign assets are public/merch/drop-001/*.webp. Replace matching 480, 960 and 1440 versions together with the same crop and dimensions. Update alt text if the subject changes.
3. Vercel → project → Settings → Environment Variables. Select Preview and restrict to the staging branch. Use a stable HTTPS staging hostname. Configure Production separately after approval. Use distinct projects, credentials and webhook secrets. Never share secrets via chat or commit them.
4. Razorpay Dashboard → Test Mode → Account & Settings → API Keys → Generate. Set automatic payment capture. Webhooks → Add New → https://STAGING-HOST/api/merch?action=webhook. Subscribe to payment.captured and order.paid. Set a unique signing secret and alert email. Ensure the endpoint accepts provider POSTs without a Vercel login or redirect. Use the same final host for STORE_ORIGIN with no trailing slash.
5. Resend → Domains → Add Domain. Publish the displayed DKIM and SPF records at your DNS provider and verify. API Keys → Create → sending access to that domain. Use controlled test mailboxes. Confirm receipts for owner, buyer, shipment and refund.
6. Supabase → Integrations → Cron and pg_net. Vault → add merch_origin and merch_cron_secret matching STORE_ORIGIN and CRON_SECRET. Run the schedule in MERCH_SETUP.md section 4 once per environment. For a drop use every minute (* * * * *). Inspect net._http_response for 200 and empty capture backlog. The worker handles ten queued payments, three fallback checks and two messages per run. Watch oldest unsent age. Increase capacity before a larger drop.
7. Enable both staging preview flags as false, MERCH_CHECKOUT_ENABLED=true and merch_settings.enabled=true only on staging. Rebuild after environment changes. Confirm test banner before submitting anything.

## Environment checklist

|Scope|Names and values|
|---|---|
|Public website|VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_RECAPTCHA_SITE_KEY for that environment|
|Preview defaults|VITE_MERCH_PREVIEW_ONLY=true, MERCH_PREVIEW_ONLY=true, MERCH_CHECKOUT_ENABLED=false|
|Server database|SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY from Supabase project API settings|
|Origin|STORE_ORIGIN matching staging or https://www.badatgames.net|
|Payments|RAZORPAY_MODE=test in Preview. RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET must belong to the same mode|
|Private random values|MERCH_RATE_SECRET and CRON_SECRET, generate independent 32-byte random secrets per environment|
|Email|RESEND_API_KEY, MERCH_FROM_EMAIL, MERCH_OWNER_EMAIL|
|Shipping|MERCH_SERVICEABLE_PINS if coverage is restricted|
|Production approvals|MERCH_PROVIDER_APPROVED, MERCH_HOSTING_APPROVED, MERCH_LEGAL_APPROVED default false. Set each true only after actual sign-off|

## Merch admin

On the isolated staging project, apply supabase/migrations/202612190001_admin_promos.sql after the earlier migrations. In Supabase → Authentication → Users, create or select confirmed operator accounts and add their comma-separated UUIDs to MERCH_ADMIN_USER_IDS. Set MERCH_ADMIN_PUBLISHABLE_KEY to the publishable API key from that same project. Set both variables in the server environment. Restart the local runner and sign in at /admin/merch. The access token is held for the browser tab session.

Products lists approved white variants, physical stock and prices in INR. Leave sale price blank to clear it. Orders shows payment and fulfilment separately. Only ship paid orders. Save the carrier, tracking number and optional tracking link with the Shipped status to queue a customer notification. Promotions support a minimum subtotal, expiry and a shared usage limit. Active reservations hold a use until expiry. Disable new sales from Store settings when necessary. Audit log records admin edits without buyer contact or address details.

Approved production white tee stock is S 2, M 0, L 0, XL 3 and 2XL 1. All other inventory is zero. The cap remains Coming Soon. The migration does not seed any inventory.

## Release and daily operations

- [ ] Verify npm run build, npm run lint, npm test and npm audit. Run Supabase REST tests only with TEST_SUPABASE_URL and TEST_SUPABASE_SERVICE_ROLE_KEY for an empty disposable project, TEST_DB_ALLOW_WRITES=true and TEST_SUPABASE_ANON_KEY for the access test. Remove test variables afterward.
- [ ] On desktop and mobile check gallery, zoom, keyboard navigation, bag refresh and totals. Exercise test payments, dismissal, failure, retry, duplicate events, browser closure, expiry, no-stock capture, email retries and refunds. Confirm rejected anonymous database access. Reconcile captured totals to orders and stock.
- [ ] **Mandatory launch gate** Verify a genuine Razorpay Test Mode event against hosted pre-production over HTTPS. Match its provider event ID to a valid signature, accepted queue entry and processed worker log. Confirm duplicate delivery leaves stock and notifications unchanged. The temporary tunnel does not satisfy this gate.
- [ ] After owner approval only, verify KYC, settlements, live keys, automatic capture, and a separate live webhook at https://www.badatgames.net/api/merch?action=webhook. Set production RAZORPAY_MODE=live. Confirm approved production inventory, policies and worker health. Release with database sales disabled. After release approval set preview flags false, checkout and approval flags true, deploy the approved build and turn on merch_settings.enabled last.
- [ ] For every order check Razorpay capture, amount and merch_orders.status=paid. Never pack reserved, expired, paid_review or refunded orders. Filter Pending, pack once, set Packed. Book shipment manually. Enter courier and tracking before Shipped, then mark Delivered on proof. Check merch_outbox.sent_at after each email. Review failures in Resend. After 12 attempts or 23 hours verify delivery manually before resending.
- [ ] Cancellation alone moves no money. Resolve paid_review with the buyer. Process a full refund in Razorpay, verify completion, enter refund_reference and set status=refunded and fulfilment=Refunded. Partial refunds require manual accounting. Restore only deducted, saleable, returned units once and log the adjustment. A paid_review order deducted no stock.
- [ ] Check merch_captures, pending creating: references, webhook failures, unsent notifications and payment discrepancies daily and during each drop. Compare Razorpay receipts before resolving ambiguous orders. Stop new sales immediately by setting merch_settings.enabled=false, then MERCH_CHECKOUT_ENABLED=false and redeploy. Continue processing existing payments, webhooks and jobs. Previously opened provider windows may still pay.
