# Controlled rollout on the existing Vercel project

This plan supersedes the separate QA project. Keep the existing project, repository, domain, analytics and non-merch environment settings. The rollout below requires explicit approval before each production write, deployment, live credential activation or payment.

## Approvals remaining

- The selling brand, business address and support email are approved. Supply the proprietor’s legal name for disclosure, the business postal PIN, customer-care phone, and the grievance officer’s name, designation and contact details. Confirm the merchandise origin and applicable product or package declarations. Review the [Consumer Protection (E-Commerce) Rules](https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf) with the business adviser.
- Keep live checkout closed until a tax adviser confirms the allowed shipping area for the unregistered proprietor. Section 24 generally requires registration for interstate taxable supplies, subject to applicable exemptions. Do not collect GST separately while unregistered. Enter only adviser-approved, courier-serviceable PINs in MERCH_SERVICEABLE_PINS. The live checkout gate requires a nonempty, valid PIN list. [CGST Act](https://cbic-gst.gov.in/pdf/CGST-Act-Updated-01082021.pdf) · [CBIC registration FAQ](https://cbic-gst.gov.in/pdf/new-faq-on-gst-second-edition.pdf)
- Confirm the returns address and size-exchange shipping responsibility, product measurement method, privacy retention process, and the studio’s grievance handling process. The policies contain the approved dispatch, cancellations, return and refund rules.
- Supply verified portraits if wanted. Supermarket Showdown has no approved content and is excluded from navigation.

## Production SQL Editor sequence

Use [bag-merch-production](https://supabase.com/dashboard/project/txmyluhhiwphbkijshko/sql/new), project ref `txmyluhhiwphbkijshko` (London). Open a new query for each file, paste the complete SQL, run it once, and wait for success before continuing. Stop at the first error and keep the file name and error text. SQL Editor runs do not record CLI migration history, so retain the list of successful files.

1. [202612010001_merch.sql](../supabase/migrations/202612010001_merch.sql)
2. [202612180001_fulfilment.sql](../supabase/migrations/202612180001_fulfilment.sql)
3. [202612190001_admin_promos.sql](../supabase/migrations/202612190001_admin_promos.sql)
4. [202612190002_merch_hidden.sql](../supabase/migrations/202612190002_merch_hidden.sql)
5. [202612190003_merch_email_copy.sql](../supabase/migrations/202612190003_merch_email_copy.sql)
6. [202612190004_merch_tracking_url.sql](../supabase/migrations/202612190004_merch_tracking_url.sql)
7. [01_merch_api_grants.sql](../supabase/production/01_merch_api_grants.sql)
8. [02_merch_launch_stock.sql](../supabase/production/02_merch_launch_stock.sql)

The grants script enables RLS on all nine merch tables and grants only the server role the required table, sequence and RPC privileges. Browser roles have no table, sequence or RPC access, including after an admin signs in. Keep the Data API enabled with the public schema exposed for the server. [Supabase Data API permissions](https://supabase.com/docs/guides/api/securing-your-api)

After the stock script, expect shipping `14900` paise and `enabled=false`. White tees total six units at ₹999. The cap is Coming Soon at ₹499 with zero units. A one-tee quote before promos is ₹1,148 once checkout is enabled.

## Prepare, with checkout closed

1. In the existing Vercel project, check **Settings → Git** for the Production Branch, **Domains** for the canonical HTTPS origin, **Environment Variables** for scopes and **Deployments** for the active production build. Record the current deployment ID, commit and URL as the rollback target and verify Instant Rollback eligibility. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
2. Use a separate production commerce Supabase project and keep the existing site's browser Supabase configuration for games, news and other site content. Back up and inspect applied migrations. Use the SQL Editor sequence above. Leave `merch_settings.enabled=false`.
3. Create confirmed Supabase Auth operator accounts in the production commerce project. Use their UUIDs for `MERCH_ADMIN_USER_IDS` and the project's publishable key for `MERCH_ADMIN_PUBLISHABLE_KEY`. Use the production project URL and server-only secret key for `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Staging user UUIDs and credentials must stay in staging.
4. Verify the launch stock and prices from the SQL results, then from the production admin after an approved deployment. Keep staging fixtures and promo codes in staging. Record the external courier, tracking number and optional HTTPS tracking link before marking an order Shipped. This queues the customer shipment email.
5. Read-only Razorpay review starts in **Account & Settings**. Check **Business Settings** for legal/display identity and support information, **Website & App Settings** for the approved domain, **Checkout Settings** for logo/display name, **Payment Methods** for enabled methods, **Payments & Refunds** for capture, and **Bank Account & Settlements** for verified bank details and schedule. Do not change settings or generate live credentials without approval. [Razorpay dashboard settings](https://razorpay.com/docs/payments/dashboard/account-settings/)
6. In Vercel Production, prepare `STORE_ORIGIN` using the canonical HTTPS origin, `MERCH_RATE_SECRET` and `CRON_SECRET` as distinct random values, and approved `RESEND_API_KEY`, `MERCH_FROM_EMAIL` and `MERCH_OWNER_EMAIL`. Keep `MERCH_CHECKOUT_ENABLED=false`, `MERCH_PILOT_ONLY=true`, and unresolved approval flags false. Review `.env.example` for the complete inventory. Prepare live keys and a separate signing secret only after owner approval.
7. After deploy approval, release the preview-only storefront first and check existing routes and production admin access. Set up the permanent webhook and worker as described below.

### Vercel Production variables

| Variables | Closed setup |
| --- | --- |
| VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_RECAPTCHA_SITE_KEY | Keep the existing website settings |
| SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | https://txmyluhhiwphbkijshko.supabase.co and its server-only secret key |
| MERCH_ADMIN_USER_IDS, MERCH_ADMIN_PUBLISHABLE_KEY | Comma-separated confirmed production Auth users and this project’s publishable key |
| STORE_ORIGIN | https://www.badatgames.net |
| MERCH_CHECKOUT_ENABLED, MERCH_PILOT_ONLY | false, true |
| MERCH_PREVIEW_ONLY, VITE_MERCH_PREVIEW_ONLY | true, true for the first release |
| MERCH_RATE_SECRET, CRON_SECRET | Separate random secrets |
| RESEND_API_KEY, MERCH_FROM_EMAIL, MERCH_OWNER_EMAIL | Approved Resend sending key, verified sender and studio inbox |
| MERCH_PROVIDER_APPROVED, MERCH_LEGAL_APPROVED, MERCH_HOSTING_APPROVED, MERCH_SERVICEABLE_PINS | Three false flags and an unset PIN list until reviewed |
| RAZORPAY_MODE, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Leave unset pending live activation approval |

After approval, use Razorpay Live Mode → Account & Settings → Webhooks → Add New Webhook. Use `https://www.badatgames.net/api/merch?action=webhook`, subscribe to `payment.captured` and `order.paid`, and use a dedicated signing secret shared only with Vercel. Set the studio inbox as the alert email. Confirm a genuine signed delivery during the approved pilot. [Razorpay webhook setup](https://razorpay.com/docs/webhooks/setup-edit-payments)

Schedule one production Supabase Cron job using [the worker recipe](MERCH_SETUP.md#4-mandatory-maintenance-schedule). Put the canonical origin and matching job secret in production Vault. Verify two runs show HTTP 200 in `net._http_response` and no reconciliation failures.

## Operator pilot, then public release

1. After live activation and test-purchase approval, set matching live Razorpay credentials and mode, the reviewed approval flags, approved live delivery PINs, both preview flags false and checkout enabled. Keep `MERCH_PILOT_ONLY=true`. Deploy the approved environment, then enable `merch_settings.enabled` last. Verify an anonymous browser still cannot request a quote, start or resume checkout.
2. The operator signs in to `/admin/merch` and selects **Enable operator checkout** in the HTTPS browser used for the approved purchase. The server grants a 20-minute, host-only HTTP-only cookie. Verify one explicitly approved live purchase end to end, including actual provider webhook delivery, one inventory deduction, buyer and owner emails, fulfilment and tracking email, and a successful hosted worker run. Capture signed receipt and processing log evidence. Checkout remains restricted during this test.
3. Open checkout to the public only with separate approval. Set `MERCH_PILOT_ONLY=false` and deploy the approved configuration.

## Stop and roll back

Set `merch_settings.enabled=false` immediately to halt new reservations and resumes. Keep webhook verification and the hosted worker online for amounts already captured. Then set `MERCH_CHECKOUT_ENABLED=false` and deploy the disabled configuration. If there is a site regression, restore the known-good Vercel deployment after checking how it handles merch callbacks and jobs. Never roll database migrations back over paid orders. Run the stop procedure during the authorized pilot and verify anonymous and operator checkout are both closed.
