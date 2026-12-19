# Hosted merch pre-production

Deployment and the single Razorpay Test Mode purchase require owner approval. Use the existing staging Supabase project, confirmed operator accounts, synthetic inventory and verified Resend sender.

## Isolated preview

1. Use a separate Vercel project for merch QA. Keep the existing website project, production branch and `badatgames.net` domains out of this setup. After approval, link the checkout to the QA project and create a **Preview** deployment. Do not use `--prod`. Even in a separate project, a Vercel Production deployment is rejected by the current Test Mode checkout gate.
2. Choose a stable HTTPS Preview hostname for the duration of QA. Use a Vercel Preview branch domain or a dedicated preview alias. Verify that the final webhook and worker URLs can be reached without a Vercel login page or redirect. If platform protection blocks them, adjust only the isolated QA project's protection after approval. The application still requires a Razorpay signature, a worker bearer secret and a Supabase operator session for their respective endpoints.
3. Scope the following variables to **Preview** in the QA project. Keep browser and server credentials pointed to staging. Rebuild after updating Vite variables.

| Area | Preview variables |
|---|---|
| Database | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` for staging |
| Admin | `MERCH_ADMIN_USER_IDS` and `MERCH_ADMIN_PUBLISHABLE_KEY` from staging |
| Checkout | `STORE_ORIGIN` equal to the final HTTPS preview origin, no trailing slash. `VITE_MERCH_PREVIEW_ONLY=false`, `MERCH_PREVIEW_ONLY=false`, `MERCH_CHECKOUT_ENABLED=true` |
| Razorpay | `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` for Test Mode |
| Server secrets | `MERCH_RATE_SECRET` and `CRON_SECRET` with distinct random values |
| Email | `RESEND_API_KEY`, `MERCH_FROM_EMAIL`, `MERCH_OWNER_EMAIL` for the verified sender and controlled QA inbox |

Retain the existing staging test quantities. Set the database checkout switch only when the preview and cron are ready. Leave all three live approval flags false.

## Hosted worker and webhook

- **Worker.** In staging Supabase Vault, set `merch_origin` to the HTTPS preview origin and `merch_cron_secret` to the preview `CRON_SECRET`. Follow the [existing Supabase Cron recipe](MERCH_SETUP.md#4-mandatory-maintenance-schedule) for `/api/merch?action=jobs` every five minutes. Run one scheduler against this database during hosted QA. Stop the local loop when switching to hosted testing. Check two consecutive `cron.job_run_details` runs and the corresponding `net._http_response` HTTP 200 results, with zero reconciliation failures. Watch for aged unsent rows, growing attempts or a capture queue that fails to drain. A successful cron invocation alone does not prove the HTTP request succeeded.
- **Webhook.** In Razorpay Test Mode, add the hosted endpoint `https://PREVIEW-HOST/api/merch?action=webhook`. Set its matching secret from the Preview configuration and subscribe to `payment.captured` and `order.paid`. Keep the endpoint pointed at a direct HTTPS URL. Leave the live webhook settings alone.

## One approved discounted checkout

1. Check the **STAGING** admin label, the storefront test banner and available staging stock. Create an enabled, one-use code with a short expiry. Use controlled test inboxes for the checkout.
2. Place one discounted Test Mode order. Compare the admin order's subtotal, shipping, discount and final total against Razorpay's captured amount. Confirm stock drops once and the order produces one customer confirmation and one owner confirmation.
3. Match Razorpay's genuine delivery and event ID to a hosted log with a valid signature and an accepted queue entry. Match its capture reference to a `processed` log after the cron run. Confirm the two provider events, if both arrive, leave the same stock and email count. Local tunnel or synthetic replay evidence does not close this launch gate.
4. In admin, pack the approved test order and mark it shipped with a clearly synthetic carrier and tracking number. Verify the hosted outbox sends one shipping email with that tracking number and the expected Reply-To. Observe the cron clearing pending work without sending duplicates. Disable the QA code afterward.

## Before production approval

- Close the hosted webhook, discounted checkout, shipping email and sustained worker checks above.
- Configure production credentials separately, including production database and Auth operator allowlist, public website keys, live Razorpay keys and a separate live signing secret, Resend and sender settings, independent scheduler/rate secrets and exact `STORE_ORIGIN`. Review the [launch checklist](MERCH_LAUNCH.md) for approval flags, database migration and disable controls.
- Enter the confirmed white tee stock only after approval. S 2, M 0, L 0, XL 3, 2XL 1. Other colours and caps are zero. Preserve staging quantities. Leave production checkout disabled until release and live activation approvals.

References: [Vercel Preview variables](https://vercel.com/docs/environment-variables), [Vercel aliases](https://vercel.com/docs/cli/alias), [Razorpay webhooks](https://razorpay.com/docs/webhooks), [Supabase Cron](https://supabase.com/docs/guides/cron).
