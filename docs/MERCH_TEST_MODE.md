# Drop 001 local Razorpay test

The storefront preview runs at http://127.0.0.1:5188/merch with `npm run dev:merch`. It serves the existing merch API on the same origin. The preview works with empty credentials. The API and checkout use the official Standard Checkout script and Razorpay Orders API.

## Configure test checkout

1. In a separate Supabase staging project, open SQL Editor and apply the two checked-in migrations in timestamp order once. Confirm the table and function permissions from the launch checklist. In Table Editor set the tee to active, add a synthetic staging quantity and price in paise for a tee variant, and set shipping in paise in merch_settings. Keep the cap sold out.
2. In Razorpay Dashboard select **Test Mode**. Under **Account & Settings → API Keys**, generate or retrieve the test key pair. Confirm test payment capture settings. Store the pair locally.
3. Fill these fields in the root .env.local using a text editor. Create it from .env.example if it is absent. Git ignores .env.local. Keep server credentials outside VITE_ variables.

| Field | Local test value |
|---|---|
| STORE_ORIGIN | http://127.0.0.1:5188 |
| SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Staging project URL and server key from its dashboard |
| RAZORPAY_MODE | test |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET | Test key pair |
| RAZORPAY_WEBHOOK_SECRET | Unique test webhook signing secret |
| MERCH_RATE_SECRET, CRON_SECRET | Independent random secrets |
| RESEND_API_KEY, MERCH_FROM_EMAIL, MERCH_OWNER_EMAIL | Staging sending key, verified sender and controlled recipient |

4. Set VITE_MERCH_PREVIEW_ONLY=false, MERCH_PREVIEW_ONLY=false and MERCH_CHECKOUT_ENABLED=true. Enable merch_settings.enabled in staging. Restart npm run dev:merch after changing variables. Confirm the test banner and INR total before opening the payment modal.
5. Complete a successful and a failed payment using the test options in Standard Checkout. Test dismissal and resume. Compare the order reference, captured amount, status and stock in staging. Verify repeat callbacks deduct stock once.
6. For provider webhooks, Razorpay needs a reachable HTTPS endpoint. Use an isolated staging deployment or HTTPS tunnel to the local test runner. In **Test Mode → Webhooks**, add the public origin plus /api/merch?action=webhook with the separate test signing secret. Subscribe to payment.captured and order.paid. A signed webhook queues the event. Run the authenticated jobs endpoint or stage the scheduled worker from the launch checklist, then confirm the event is processed and inventory is deducted once. Verify reconciliation by closing the checkout tab after capture.

## Production checklist

- [ ] Complete hosted staging checks for payments, webhooks, duplicate events, inventory, recovery and emails.
- [ ] Resolve Razorpay business-category correction with support and confirm activation and capture configuration.
- [ ] Approve final product pricing, inventory, shipping, policies and artwork.
- [ ] Confirm independent production secrets, webhook and worker health. Follow the release and emergency-disable steps in [MERCH_LAUNCH.md](MERCH_LAUNCH.md).
- [ ] Obtain owner approval for production deployment and live checkout.

[Razorpay Standard Checkout documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
