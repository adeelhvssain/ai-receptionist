# Production Deployment

## MVP Hosting Shape

Use:

- Vercel for the Next.js app.
- A managed PostgreSQL provider for `DATABASE_URL`.
- GitHub Actions as the required quality gate before merge.
- `vercel.json` as the source-controlled deployment configuration.

Twilio and ElevenLabs can be added after the app and dashboard are live over HTTPS.

For the first deployment, follow `docs/vercel-deployment-checklist.md`.

## Required Environment Variables

Set these in the production hosting environment:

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
```

`ADMIN_PASSWORD` should be a strong unique password. `ADMIN_AUTH_SECRET` should be a long random value and must not be reused between environments.

## Optional Environment Variables

These are intentionally optional until the SMS and voice branches are built:

```env
BUSINESS_PHONE_NUMBER=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VOICE_NUMBER=
TWILIO_FROM_NUMBER=
TWILIO_SMS_ENABLED=false
TWILIO_WEBHOOK_BASE_URL=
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
ELEVENLABS_AGENT_ID=
RATE_LIMIT_ENABLED=true
RATE_LIMIT_PUBLIC_BOOKINGS_LIMIT=20
RATE_LIMIT_PUBLIC_BOOKINGS_WINDOW_SECONDS=60
RATE_LIMIT_VOICE_TOOLS_LIMIT=120
RATE_LIMIT_VOICE_TOOLS_WINDOW_SECONDS=60
RATE_LIMIT_TWILIO_CALLBACKS_LIMIT=180
RATE_LIMIT_TWILIO_CALLBACKS_WINDOW_SECONDS=60
```

Keep `TWILIO_SMS_ENABLED=false` until the Twilio number is verified and you are ready for real customer messages. With the flag disabled, queued SMS records remain in the database and dispatch sends nothing.

Set `VOICE_API_SECRET` before connecting ElevenLabs tools. Configure ElevenLabs to send it through the `X-Voice-Api-Secret` environment-variable header defined in the tool manifest.

Set `BOOKING_VERIFICATION_SECRET` to a separate long random value. Amendments and cancellations require Twilio SMS to be enabled so the backend can send short-lived verification codes directly to the number stored on the booking.

Set `MONITORING_API_SECRET` before connecting uptime tooling. Configure the monitor to call `/api/monitoring/summary` with `Authorization: Bearer <MONITORING_API_SECRET>`; the response exposes aggregate counts and alert signals without customer names or phone numbers.

Rate limits default to a safe MVP baseline. Leave `RATE_LIMIT_ENABLED=true` unless you are debugging locally; for multi-instance production traffic, replace the in-memory limiter with a shared Redis/Upstash-backed implementation.

Use `docs/elevenlabs/tool-manifest.json` and `docs/elevenlabs/agent-system-prompt.md` when configuring the ElevenLabs agent.

Use `npm --silent run elevenlabs:render-tools` with `APP_BASE_URL` to render production-ready ElevenLabs webhook tool URLs before copying them into the ElevenLabs dashboard.

Use `npm run elevenlabs:phone:check` to verify the remote Twilio number assignment. Use `npm run elevenlabs:phone:configure` only when intentionally importing or assigning the test number.

Keep `ELEVENLABS_API_KEY`, `ELEVENLABS_ENVIRONMENT`, and `ELEVENLABS_PHONE_LABEL` in the local operator environment or CI secret store used for phone provisioning. The deployed app does not need the ElevenLabs management API key.

Use `docs/twilio-phone-routing.md` when configuring Twilio call status callbacks.

Use `docs/live-routing-runbook.md` before connecting a Twilio number to ElevenLabs or forwarding the real restaurant number.

## First Deployment

1. Merge a green PR into `main`.
2. Create a production PostgreSQL database.
3. Add the required environment variables in Vercel.
4. Confirm Vercel is using `npm run vercel-build`.
5. Deploy the app from `main`.
6. Run migrations against production:

```bash
DATABASE_URL="postgresql://..." npm run db:migrate:deploy
```

7. Visit `/api/health`; it should return `status: "ok"`.
8. Run `npm run deploy:smoke` with `DEPLOYMENT_URL`, `VOICE_API_SECRET`, and `MONITORING_API_SECRET`.
9. Visit `/admin/bookings` and sign in with the configured admin credentials.
10. Create a test booking and verify it appears in the dashboard.
11. Visit `/admin/audit-logs` and verify the admin booking change was recorded.

## Release Verification

Before tagging a release:

```bash
npm run deploy:verify
```

After deployment:

- Run `DEPLOYMENT_URL="https://..." VOICE_API_SECRET="..." MONITORING_API_SECRET="..." npm run deploy:smoke`.
- Optionally set `SMOKE_TEST_DATE=YYYY-MM-DD` when you want smoke booking checks to use a specific open date.
- Check `/api/health`.
- Check `/api/monitoring/summary` with the monitoring bearer token and confirm alerts are either empty or expected.
- Run `DEPLOYMENT_URL="https://..." MONITORING_API_SECRET="..." npm run monitor:production` for the same check used by the scheduled GitHub monitor.
- Check `/admin/bookings`.
- Check `/admin/call-logs`.
- Check `/admin/audit-logs`.
- Download the CSV export for a test booking date from `/admin/bookings`.
- Create, edit, approve, decline, and cancel test bookings.
- Confirm SMS records are queued only while `TWILIO_SMS_ENABLED=false`.
- Set `TWILIO_SMS_ENABLED=true` only for a controlled SMS smoke test to a known test number.
- Confirm `/api/voice/context` rejects missing bearer tokens and accepts the configured `VOICE_API_SECRET`.
- Confirm Twilio call status callbacks reach `/api/twilio/status-callback` and create `CallLog` records before routing the real restaurant number.
- Run `DEPLOYMENT_URL="https://..." VOICE_API_SECRET="..." MONITORING_API_SECRET="..." ELEVENLABS_API_KEY="..." ELEVENLABS_AGENT_ID="..." TWILIO_VOICE_NUMBER="+44..." npm run live-routing:check` before connecting a live test number.
- Confirm no real calls are triggered until ElevenLabs is intentionally enabled.

## Operational Notes

- Run `npm run db:migrate:deploy` for schema migrations; do not run `prisma migrate dev` against production.
- The `Production Monitor` GitHub Actions workflow runs every 30 minutes and can be manually dispatched from the Actions tab.
- Set GitHub repository secrets `PRODUCTION_DEPLOYMENT_URL` and `MONITORING_API_SECRET` before relying on scheduled monitoring.
- Keep production secrets only in the hosting provider or CI secret store.
- Rotate `ADMIN_AUTH_SECRET` if the admin password or session secret is exposed.
- Keep the dashboard URL private, but do not rely on obscurity; admin auth is still required.
- Use a staging deployment before routing the real restaurant phone number.
