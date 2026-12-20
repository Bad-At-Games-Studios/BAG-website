# BAG Netlify validation setup

Use the existing badatgames Netlify project. The Production deploy context publishes to https://badatgames.netlify.app. This validation site uses the original public website database and the separate staging merch database.

## Project environment variables

Open Project configuration → Environment variables. Keep the three existing public website variables unchanged. For all entries below select **Production only**. Leave Deploy Previews, Branch deploys and Development without these merch credentials. Set **Contains secret values** as indicated. Enter values directly in the dashboard.

| Variable | Value or source | Secret |
| --- | --- | --- |
| STORE_ORIGIN | https://badatgames.netlify.app | No |
| SUPABASE_URL | https://spzvqoauovxkjmtpqklh.supabase.co (bag-merch-staging) | No |
| SUPABASE_SERVICE_ROLE_KEY | Staging Supabase Settings → API Keys → secret key (`sb_secret_…`) | Yes |
| MERCH_ADMIN_PUBLISHABLE_KEY | Publishable key (`sb_publishable_…`) from the same staging project | No |
| MERCH_ADMIN_USER_IDS | Confirmed staging admin Auth UUIDs, comma-separated | No |
| MERCH_CHECKOUT_ENABLED | false | No |
| MERCH_PREVIEW_ONLY | true | No |
| VITE_MERCH_PREVIEW_ONLY | true | No |
| MERCH_PILOT_ONLY | true | No |
| MERCH_PROVIDER_APPROVED | false | No |
| MERCH_LEGAL_APPROVED | false | No |
| MERCH_HOSTING_APPROVED | false | No |
| RAZORPAY_MODE | test | No |
| RAZORPAY_KEY_ID | Razorpay Test Mode key ID (`rzp_test_…`) | No |
| RAZORPAY_KEY_SECRET | Secret matching that Test Mode key ID | Yes |
| RAZORPAY_WEBHOOK_SECRET | Dedicated Test Mode signing secret for the Netlify endpoint, generated independently of the API key secret | Yes |
| MERCH_RATE_SECRET | Fresh random secret of at least 32 bytes | Yes |
| CRON_SECRET | Separate random secret of at least 32 bytes, matched in staging Vault only if the scheduler is pointed here | Yes |
| RESEND_API_KEY | Staging Resend sending key for the verified sender domain | Yes |
| MERCH_FROM_EMAIL | Existing verified Resend sender value used in staging | No |
| MERCH_OWNER_EMAIL | badatgamesstudio@gmail.com | No |
| MERCH_SERVICEABLE_PINS | Leave unset for this validation | — |

Node 24 and the Netlify build identifier are set in netlify.toml. Keep the Functions directory outside dist. Keep local environment files and Vercel settings unchanged.

## Hosted smoke check after the approved Netlify publish

1. Use the branch containing the Netlify configuration and current merch assets. The repository build command is npm run build and the publish directory is dist. Check the published commit in Netlify Deploy details.
2. Refresh /game, /news, /merch and /admin/merch directly. Check the public website data and reCAPTCHA on this hostname. Check that /api/merch?action=catalog reports enabled=false, /api/merch?action=jobs returns 401 without a worker bearer token, and an unknown /api route returns 404.
3. Sign in using a confirmed staging account. Verify that Merch admin displays STAGING and inventory is readable. Keep checkout disabled.
4. If webhook or worker validation is approved, use only Razorpay Test Mode with the Netlify webhook at /api/merch?action=webhook. Keep the existing staging worker schedule in place until any switch is explicitly approved. Use one five-minute scheduler for the staging database. Endpoint reachability alone does not verify genuine webhook delivery or email retries.

Leave custom domain and DNS configuration in place.
