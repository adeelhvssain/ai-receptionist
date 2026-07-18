# Twilio Phone Routing

This guide covers the app-side setup for the native ElevenLabs/Twilio integration and call status callbacks before the real restaurant number is connected.

For the full controlled go-live sequence, use `docs/live-routing-runbook.md`.

## Number Roles

- `TWILIO_VOICE_NUMBER` is the purchased Twilio number used for inbound calls.
- `TWILIO_FROM_NUMBER` is the SMS sender and may use the same number when it supports SMS.
- Start with a temporary Twilio number. Forward or port the restaurant number only after staging calls pass.

Use `npm run elevenlabs:phone:check` for a read-only assignment check and `npm run elevenlabs:phone:configure` to explicitly import and assign the number.

## Status Callback Endpoint

Configure Twilio Voice call progress callbacks to:

```text
POST https://your-app.example.com/api/twilio/status-callback
```

The endpoint accepts Twilio `application/x-www-form-urlencoded` status callback requests and persists them as `CallLog` records.

Recent callbacks are visible in the admin dashboard at:

```text
https://your-app.example.com/admin/call-logs
```

## Callback Events

Enable these call progress events:

```text
initiated
ringing
answered
completed
```

Twilio sends `CallStatus` values such as `queued`, `ringing`, `in-progress`, `completed`, `busy`, `failed`, `no-answer`, and `canceled`.

## Webhook Security

The endpoint validates `X-Twilio-Signature` using `TWILIO_AUTH_TOKEN`.

Set:

```env
TWILIO_AUTH_TOKEN=
TWILIO_WEBHOOK_BASE_URL=https://your-app.example.com
```

`TWILIO_WEBHOOK_BASE_URL` should match the public HTTPS origin Twilio calls. This helps signature validation when the app receives proxied internal URLs in local/staging environments.

## Database Migration

This feature adds `CallLog`, so production needs:

```bash
DATABASE_URL="postgresql://..." npm run db:migrate:deploy
```

## Rollout Notes

- Keep `TWILIO_SMS_ENABLED=false` until SMS is deliberately tested.
- Do not route the real restaurant number until callbacks appear in `CallLog`.
- Confirm callbacks appear in `/admin/call-logs` during staging tests.
- After importing the number into ElevenLabs, re-check the Twilio number's voice configuration and confirm status callbacks still reach the app.
- Confirm forwarded calls preserve the original caller ID before relying on `{{system__caller_id}}`; always ask the caller to confirm their contact number.
- Treat call metadata as customer personal data.
- Add recording/transcript storage only after a privacy policy and retention policy exist.
