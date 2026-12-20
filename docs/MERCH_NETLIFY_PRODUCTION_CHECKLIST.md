# Netlify production migration checklist

Production cutover requires separate approval. Keep production checkout closed until the operator pilot passes and opening is approved.

- [x] BAG-13 verified the ₹1,298 Test Mode checkout, one size-M deduction (4 to 3), both confirmation emails and the five-minute hosted worker.
- [x] BAG-17 verified both fresh signed Razorpay events, payment.captured and order.paid. The worker drained the capture without a second deduction or email. Razorpay showed one captured payment. Size S moved from 5 to 4.
- [ ] Confirm the final host, commercial plan and traffic headroom. Record the current Vercel deployment, DNS records, and the rollback procedure. Leave DNS and the Vercel project unchanged until cutover approval.
- [ ] Prepare a separate production configuration. The current Netlify Function pins the staging Supabase project and rejects live Razorpay keys. Update that guard deliberately for an approved production target and preserve staging isolation. Verify build and runtime variables separately. Retain the original public website Supabase and reCAPTCHA configuration.
- [x] Reconfirmed the prepared production catalog read-only. White tees cost ₹999 with stock S 2, M 0, L 0, XL 3, 2XL 1. The ₹499 cap is Coming Soon with zero stock. Shipping is ₹149 and production checkout is disabled.
- [ ] Apply the shipping-correction migration (202612200001_merch_shipping_correction.sql) to production only after approval. It adds a service-only RPC that edits shipping on paid, undispatched orders and audits changed field names.
- [ ] Verify the prepared production Supabase schema, RLS, server-only grants, confirmed admin accounts, and inventory. White tees S 2, M 0, L 0, XL 3, 2XL 1 at ₹999. Cap Coming Soon at ₹499 with stock zero. Shipping ₹149. Keep the store database disabled.
- [ ] Resolve legal disclosures, GST and courier PIN coverage. Set only approved serviceable PINs. Verify production Resend sender and owner inbox, and preserve Reply-To.
- [ ] With approval, publish closed checkout. Smoke-test canonical routes, mobile, admin, policies and assets. Register the permanent Razorpay webhook for payment.captured and order.paid with its separate production signing secret. Deploy exactly one five-minute production worker using separately scoped Vault credentials and verify its HTTP response.
- [ ] With separate approval, run one live operator-only purchase. Verify Razorpay capture and webhook, exactly-once inventory, immediate confirmations, hosted retry behavior, tracking and shipment email. Disable checkout if anything fails, and keep webhook reconciliation running.
- [ ] Open public checkout only after final approval. Monitor payments, stock, outbox and provider delivery and retain the ability to disable new checkout immediately.
