# Live Routing Runbook

Use this runbook before connecting the restaurant number to the AI receptionist.

## Goal

Route a controlled test phone number through Twilio and ElevenLabs first. Do not forward or port the real restaurant number until the readiness checks and staging calls pass.

## Required Production Config

Set these in Vercel Production:

```env
TWILIO_AUTH_TOKEN=
TWILIO_ACCOUNT_SID=
TWILIO_FROM_NUMBER=
TWILIO_SMS_ENABLED=true
TWILIO_WEBHOOK_BASE_URL=https://purple-olive-ai-receptionist.vercel.app
VOICE_API_SECRET=
BOOKING_VERIFICATION_SECRET=
MONITORING_API_SECRET=
OWNER_PHONE_NUMBER=
```

Use a controlled test number before enabling SMS in production. Amendments and cancellations must escalate while Twilio SMS or booking verification is unavailable.

Redeploy after changing Vercel environment variables.

## Readiness Gate

Run:

```bash
DEPLOYMENT_URL="https://purple-olive-ai-receptionist.vercel.app" \
VOICE_API_SECRET="same_value_as_vercel" \
MONITORING_API_SECRET="same_value_as_vercel" \
npm run live-routing:check
```

This must pass before live routing. It verifies:

- production health is ok and booking verification is configured
- monitoring has no critical alerts
- voice tools reject missing auth
- voice context accepts configured auth
- booking validation is reachable
- Twilio callback validation is configured
- admin dashboard stays protected

If the Twilio callback check fails with `503`, `TWILIO_AUTH_TOKEN` is not configured in production.

## ElevenLabs Setup

1. Configure tools using `docs/elevenlabs/tool-manifest.json`.
2. Use `docs/elevenlabs/agent-system-prompt.md` as the agent system prompt.
3. Create an ElevenLabs dynamic variable with label/name `voice_api_secret`, type `String`, production value equal to `VOICE_API_SECRET`, and use it in tool headers as `X-Voice-Api-Secret: { "env_var_label": "voice_api_secret" }`.
4. Generate production-ready tool config:

```bash
APP_BASE_URL="https://purple-olive-ai-receptionist.vercel.app" \
ELEVENLABS_TOOLS_OUTPUT="/tmp/elevenlabs-tools.json" \
npm --silent run elevenlabs:render-tools
```

5. Create each tool from `/tmp/elevenlabs-tools.json`.
6. Test tool calls in ElevenLabs before attaching a phone number.

## Twilio Setup

1. Use a Twilio test number first.
2. Configure call status callbacks:

```text
POST https://purple-olive-ai-receptionist.vercel.app/api/twilio/status-callback
```

3. Enable call progress events:

```text
initiated
ringing
answered
completed
```

4. Confirm callbacks appear in `/admin/call-logs`.
5. Connect the Twilio test number to the ElevenLabs agent.

## Controlled Test Calls

Run at least these calls from a known mobile:

1. Ask for opening hours and parking.
2. Book a table for 2 during normal opening hours.
3. Book a table for 9 and confirm it becomes pending approval.
4. Ask to amend the small booking, confirm an SMS code arrives, provide the code, and verify the change succeeds without the agent speaking internal IDs or tokens.
5. Ask to cancel the booking and confirm a fresh cancellation-scoped code is required; the amendment token must not be reusable.
6. Make a complaint and confirm escalation behaviour.
7. Say something unclear and confirm escalation behaviour.

After each test, check:

- `/admin/bookings`
- `/admin/call-logs`
- `/admin/audit-logs`
- `/api/monitoring/summary`

## Go-Live Rules

- Keep the old manual/paper process running during the pilot.
- Start with quiet hours before peak Friday/Saturday service.
- Keep the owner's phone available for escalation.
- Do not enable delivery claims; the prompt and FAQs must keep saying collection only.
- Keep `TWILIO_SMS_ENABLED=false` until a controlled SMS test passes, then enable it before accepting voice amendments or cancellations.
- If call quality or booking accuracy is poor, remove the number from ElevenLabs routing and return to manual forwarding.

## Rollback

If anything behaves badly:

1. Disable the Twilio number's routing to ElevenLabs.
2. Restore the previous call forwarding path to the owner's phone.
3. Keep the app deployed so existing bookings remain visible.
4. Review `/admin/call-logs`, `/admin/audit-logs`, and monitoring alerts before retrying.
