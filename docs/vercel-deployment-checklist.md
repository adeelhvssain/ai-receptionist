# Vercel Deployment Checklist

Use this checklist for the first production deployment and for any future SaaS tenant rollout.

## 1. Create Infrastructure

- Create a managed PostgreSQL database with connection pooling.
- Prefer a UK/EU region close to Vercel `lhr1` where possible.
- Create a Vercel project from the GitHub repository.
- Confirm Vercel uses:
  - Framework preset: `Next.js`
  - Install command: `npm ci`
  - Build command: `npm run vercel-build`

## 2. Configure Environment Variables

Set production variables in Vercel:

```env
DATABASE_URL=
ADMIN_USERNAME=
ADMIN_PASSWORD=
ADMIN_AUTH_SECRET=
OWNER_PHONE_NUMBER=
BUSINESS_ID=
BUSINESS_NAME=
BUSINESS_ADDRESS=
BUSINESS_TIME_ZONE=
BOOKING_LARGE_PARTY_THRESHOLD=
BOOKING_TABLE_DURATION_MINUTES=
BOOKING_APPROXIMATE_CAPACITY=
BOOKING_OPENING_HOURS_JSON=
BOOKING_FIXED_APPROVAL_DATES_JSON=
BOOKING_REQUIRE_FRIDAYS_IN_DECEMBER=
BOOKING_REQUIRE_UK_MOTHERS_DAY=
BOOKING_REQUIRE_UK_FATHERS_DAY=
BUSINESS_FAQS_JSON=
VOICE_API_SECRET=
BOOKING_VERIFICATION_SECRET=
BOOKING_VERIFICATION_CODE_TTL_SECONDS=300
BOOKING_VERIFICATION_TOKEN_TTL_SECONDS=600
BOOKING_VERIFICATION_MAX_ATTEMPTS=5
MONITORING_API_SECRET=
MONITORING_PENDING_APPROVAL_ALERT_THRESHOLD=5
MONITORING_QUEUED_SMS_MAX_AGE_MINUTES=15
MONITORING_FAILED_SMS_ALERT_THRESHOLD=1
MONITORING_FAILED_CALL_ALERT_THRESHOLD=1
```

Keep these disabled or blank for the first deploy unless intentionally testing:

```env
TWILIO_SMS_ENABLED=false
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VOICE_NUMBER=
TWILIO_FROM_NUMBER=
TWILIO_WEBHOOK_BASE_URL=
ELEVENLABS_AGENT_ID=
```

Do not add `ELEVENLABS_API_KEY` to Vercel; keep it in the local or CI environment used to run the phone provisioning commands.

## 3. Deploy Database Migrations

Run migrations against production before the first live smoke test:

```bash
DATABASE_URL="postgresql://..." npm run db:migrate:deploy
```

Do not run `prisma migrate dev` against production.

## 4. Deploy App

- Merge a green PR into `main`.
- Let Vercel deploy from `main`.
- Confirm the deployment build uses `npm run vercel-build`.

## 5. Smoke Test

Set the deployed URL and voice secret locally:

```bash
export DEPLOYMENT_URL="https://your-project.vercel.app"
export VOICE_API_SECRET="same_value_as_vercel"
export MONITORING_API_SECRET="same_value_as_vercel"
export SMOKE_TEST_DATE="2026-06-09"
```

Run:

```bash
npm run deploy:smoke
```

The smoke test checks:

- `/api/health` returns healthy.
- `/api/monitoring/summary` accepts the monitoring bearer token and returns aggregate metrics.
- Homepage loads.
- Admin page redirects unauthenticated visitors to login.
- Admin APIs reject unauthenticated requests.
- Admin CSV export rejects unauthenticated requests.
- Voice APIs reject missing bearer auth.
- Public booking evaluation is reachable.
- Twilio callbacks reject invalid signatures or report missing webhook config.
- Voice context accepts the configured bearer token.

## 6. Manual Verification

- Open `/admin/bookings`.
- Sign in with production admin credentials.
- Create a small confirmed booking.
- Create a large pending-approval booking.
- Approve, decline, edit, and cancel test bookings.
- Confirm booking creation SMS records are queued, but not sent while `TWILIO_SMS_ENABLED=false`.
- Before testing amendments or cancellations, enable Twilio SMS and confirm a verification code reaches a controlled test number.
- Confirm the ElevenLabs tool manifest base URL matches the production URL.
- Confirm Twilio callback URL is set to `/api/twilio/status-callback` before live routing.
- Run `npm run live-routing:check` before connecting Twilio to ElevenLabs.
- Confirm `/api/health` reports `checks.bookingVerification.configured` as `true`.

## 7. Release Safety

- Do not connect the restaurant phone number yet.
- Do not enable real SMS until a known test number receives a controlled confirmation.
- Do not attach ElevenLabs to Twilio until `/api/voice/context` and booking tool calls pass over HTTPS.
- Add GitHub repository secrets `PRODUCTION_DEPLOYMENT_URL` and `MONITORING_API_SECRET`.
- Run the `Production Monitor` workflow manually once after configuring GitHub secrets.
- Keep production secrets in Vercel and GitHub repository secrets only.
