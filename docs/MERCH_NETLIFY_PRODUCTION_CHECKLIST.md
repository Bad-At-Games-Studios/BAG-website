# Netlify production migration checklist

Production cutover requires separate approval. Keep production checkout closed until the operator pilot passes and opening is approved.

- [x] BAG-13 verified the ₹1,298 Test Mode checkout, one size-M deduction (4 to 3), both confirmation emails and the five-minute hosted worker.
- [x] BAG-17 verified both fresh signed Razorpay events, payment.captured and order.paid. The worker drained the capture without a second deduction or email. Razorpay showed one captured payment. Size S moved from 5 to 4.
- [ ] Confirm the final host, commercial plan and traffic headroom. Record the current Vercel deployment, DNS records, and the rollback procedure. Leave DNS and the Vercel project unchanged until cutover approval.
- [x] Prepare and test the production Function guard. It requires the published Netlify production deploy, the canonical HTTPS domain, the production Supabase project and a Razorpay Live Mode key ID. The existing staging configuration continues to accept only the staging project and test keys.
- [x] Reconfirmed the prepared production catalog read-only. White tees cost ₹999 with stock S 2, M 0, L 0, XL 3, 2XL 1. The ₹499 cap is Coming Soon with zero stock. Shipping is ₹149 and production checkout is disabled.
- [ ] Apply the shipping-correction migration (202612200001_merch_shipping_correction.sql) to production only after approval. It adds a service-only RPC that edits shipping on paid, undispatched orders and audits changed field names.
- [ ] Verify the prepared production Supabase schema, RLS, server-only grants, confirmed admin accounts, and inventory. White tees S 2, M 0, L 0, XL 3, 2XL 1 at ₹999. Cap Coming Soon at ₹499 with stock zero. Shipping ₹149. Keep the store database disabled.
- [ ] Resolve legal disclosures, GST and courier PIN coverage. Set only approved serviceable PINs. Verify production Resend sender and owner inbox, and preserve Reply-To.
- [ ] With approval, publish closed checkout. Smoke-test canonical routes, mobile, admin, policies and assets. Register the permanent Razorpay webhook for payment.captured and order.paid with its separate production signing secret. Deploy exactly one five-minute production worker using separately scoped Vault credentials and verify its HTTP response.
- [ ] With separate approval, run one live operator-only purchase. Verify Razorpay capture and webhook, exactly-once inventory, immediate confirmations, hosted retry behavior, tracking and shipment email. Disable checkout if anything fails, and keep webhook reconciliation running.
- [ ] Open public checkout only after final approval. Monitor payments, stock, outbox and provider delivery and retain the ability to disable new checkout immediately.

## Netlify environment switch

Use the existing badatgames Netlify project when the production credential batch is ready. Preserve its current published staging deploy until the closed production configuration is complete. Put all production merch variables in the Production deploy context only. Remove or narrow any conflicting all-context staging merch values for the production build, and keep a secure record of the staging setup for future isolation. Never import the staging env file.

Keep the existing public VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY and VITE_RECAPTCHA_SITE_KEY values for website content. Confirm Google still allows www.badatgames.net and badatgames.net. The production merchandise credentials use the separate server-side Supabase project.

| Variable | Closed production value or source |
| --- | --- |
| MERCH_NETLIFY_TARGET | production |
| STORE_ORIGIN | https://www.badatgames.net |
| SUPABASE_URL | https://txmyluhhiwphbkijshko.supabase.co |
| SUPABASE_SERVICE_ROLE_KEY | Existing production Supabase sb_secret key. Mark secret. |
| MERCH_ADMIN_PUBLISHABLE_KEY | The same production Supabase project's sb_publishable key |
| MERCH_ADMIN_USER_IDS | The two confirmed production Auth UUIDs, comma-separated |
| RAZORPAY_MODE, RAZORPAY_KEY_ID | live and the existing rzp_live key ID |
| RAZORPAY_KEY_SECRET | Existing secret for that Live Mode key ID. Mark secret. |
| RAZORPAY_WEBHOOK_SECRET | Existing dedicated production signing secret, or generate a fresh one for this endpoint. Mark secret. |
| RESEND_API_KEY | Existing production sending key for badatgames.net. Mark secret. |
| MERCH_FROM_EMAIL, MERCH_OWNER_EMAIL | Verified production sender and studio order inbox |
| MERCH_RATE_SECRET, CRON_SECRET | Separate production-only random secrets. Mark both secret. |
| MERCH_CHECKOUT_ENABLED, MERCH_PROVIDER_APPROVED, MERCH_LEGAL_APPROVED, MERCH_HOSTING_APPROVED | false |
| MERCH_PREVIEW_ONLY, VITE_MERCH_PREVIEW_ONLY, MERCH_PILOT_ONLY | true |
| MERCH_SERVICEABLE_PINS | Leave unset pending tax and courier approval |

Verify the production build uses the intended commit and that only the published canonical origin can reach production merch. Test that a preview, the netlify.app hostname and a deploy permalink cannot create or resume live checkout. Verify that anonymous checkout is disabled on the canonical domain too. Keep live API key secrets and webhook secrets out of chat, Git and browser variables.

## DNS cutover and rollback

Snapshot the GoDaddy records before changing them. The observed web records are apex A 76.76.21.21 and www CNAME badatgames.net. Keep Vercel's production deployment 46Fg2sTw9 (main, b071254) and the Vercel domain assignments available for rollback.

After DNS approval, add www.badatgames.net as Netlify's primary domain with the apex alias. Follow the exact external DNS targets shown in Netlify Domain management. The usual www target is badatgames.netlify.app. Use the displayed apex ALIAS or fallback A record as supported by GoDaddy. Leave nameservers, MX, SPF, DKIM, DMARC and verification records in place. Verify TLS and the apex-to-www redirect before switching any payment or worker traffic.

Before any live payment, rollback means restoring the recorded web DNS records and verifying the live Vercel pages. After any live capture, disable checkout first and preserve a compatible path for webhooks and reconciliation before redirecting the domain. Never undo production order or inventory data as part of a hosting rollback.

## Production webhook and worker

After DNS cutover and successful HTTPS smoke checks, add the Razorpay Live Mode endpoint https://www.badatgames.net/api/merch?action=webhook for payment.captured and order.paid. Match its signing secret to Netlify and verify a genuine event during the separately approved pilot.

In the production Supabase project, enable pg_cron and pg_net after approval. Create production Vault entries merch_origin and merch_cron_secret for the canonical origin and Netlify's production CRON_SECRET. Check that no merch worker is already active. Use the existing five-minute recipe in MERCH_SETUP.md. Require one active worker, a successful cron run and HTTP 200 with zero reconciliation failures. The staging worker and Vault entries remain on the staging project.
