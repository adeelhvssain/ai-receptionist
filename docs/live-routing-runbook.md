# Live Routing Runbook

Use this runbook before connecting the restaurant number to the AI receptionist.

## Goal

Route a controlled test phone number through Twilio and ElevenLabs first. Do not forward or port the real restaurant number until the readiness checks and staging calls pass.

## Required Production Config

Set these in Vercel Production:

```env
TWILIO_AUTH_TOKEN=
TWILIO_ACCOUNT_SID=
TWILIO_VOICE_NUMBER=
TWILIO_FROM_NUMBER=
TWILIO_SMS_ENABLED=true
TWILIO_WEBHOOK_BASE_URL=https://purple-olive-ai-receptionist.vercel.app
VOICE_API_SECRET=
BOOKING_VERIFICATION_SECRET=
MONITORING_API_SECRET=
OWNER_PHONE_NUMBER=
ELEVENLABS_AGENT_ID=
ELEVENLABS_ENVIRONMENT=production
```

Use a controlled test number before enabling SMS in production. Amendments and cancellations must escalate while Twilio SMS or booking verification is unavailable.

Redeploy after changing Vercel environment variables.

## Readiness Gate

Run:

```bash
DEPLOYMENT_URL="https://purple-olive-ai-receptionist.vercel.app" \
VOICE_API_SECRET="same_value_as_vercel" \
MONITORING_API_SECRET="same_value_as_vercel" \
ELEVENLABS_API_KEY="local_or_ci_secret" \
ELEVENLABS_AGENT_ID="configured_agent_id" \
TWILIO_VOICE_NUMBER="+44..." \
npm run live-routing:check
```

This must pass before live routing. It verifies:

- production health is ok and booking verification is configured
- the Twilio voice number is imported into ElevenLabs and assigned to the expected agent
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
3. Add the `Transfer to Human` system tool with `OWNER_PHONE_NUMBER` as its E.164 destination.
4. Create an ElevenLabs dynamic variable with label/name `voice_api_secret`, type `String`, production value equal to `VOICE_API_SECRET`, and use it in tool headers as `X-Voice-Api-Secret: { "env_var_label": "voice_api_secret" }`.
5. Generate production-ready tool config:

```bash
APP_BASE_URL="https://purple-olive-ai-receptionist.vercel.app" \
ELEVENLABS_TOOLS_OUTPUT="/tmp/elevenlabs-tools.json" \
npm --silent run elevenlabs:render-tools
```

6. Create each tool from `/tmp/elevenlabs-tools.json`.
7. Test tool calls in ElevenLabs before attaching a phone number.

## Twilio Setup

1. Purchase a voice-capable Twilio test number; a verified caller ID is not sufficient for inbound calls.
2. Set `TWILIO_VOICE_NUMBER` locally and run `npm run elevenlabs:phone:configure`.
3. Run `npm run elevenlabs:phone:check` and confirm the expected agent assignment.
4. Configure call status callbacks:

```text
POST https://purple-olive-ai-receptionist.vercel.app/api/twilio/status-callback
```

5. Enable call progress events:

```text
initiated
ringing
answered
completed
```

6. Confirm callbacks appear in `/admin/call-logs`.
7. Call the Twilio test number and confirm the ElevenLabs agent answers.

## Controlled Test Calls

Run at least these calls from a known mobile:

1. Ask for opening hours and parking.
2. Book a table for 2 during normal opening hours.
3. Book a table for 9 and confirm it becomes pending approval.
4. Ask to amend the small booking, confirm an SMS code arrives, provide the code, and verify the change succeeds without the agent speaking internal IDs or tokens.
5. Ask to cancel the booking and confirm a fresh cancellation-scoped code is required; the amendment token must not be reusable.
6. Make a complaint and confirm escalation behaviour.
7. Confirm the transfer system tool connects the caller to the owner's phone.
8. Confirm caller ID is available but the agent still asks whether it is the best contact number.
9. Say something unclear and confirm escalation behaviour.

After each test, check:

- `/admin/bookings`
- `/admin/call-logs`
- `/admin/audit-logs`
- `/api/monitoring/summary`

## Go-Live Rules

- Keep the old manual/paper process running during the pilot.
- Start with quiet hours before peak Friday/Saturday service.
- Keep the owner's phone available for escalation.
- Forward the existing restaurant line only after the temporary Twilio number passes all controlled tests.
- Verify that forwarding preserves the original caller ID; if it does not, the agent must ask for the contact number.
- Do not enable delivery claims; the prompt and FAQs must keep saying collection only.
- Keep `TWILIO_SMS_ENABLED=false` until a controlled SMS test passes, then enable it before accepting voice amendments or cancellations.
- If call quality or booking accuracy is poor, remove the number from ElevenLabs routing and return to manual forwarding.

## Rollback

If anything behaves badly:

1. Disable the Twilio number's routing to ElevenLabs.
2. Restore the previous call forwarding path to the owner's phone.
3. Keep the app deployed so existing bookings remain visible.
4. Review `/admin/call-logs`, `/admin/audit-logs`, and monitoring alerts before retrying.
