# ElevenLabs Tool Setup

This folder contains the repeatable setup assets for connecting an ElevenLabs agent to the app’s voice API.

## Files

- `tool-manifest.json`: Webhook tool definitions for the app’s `/api/voice/*` endpoints.
- `agent-system-prompt.md`: Starter system prompt for the restaurant receptionist agent.

## Prerequisites

- The app is deployed over HTTPS.
- `VOICE_API_SECRET` is set in the app environment.
- `OWNER_PHONE_NUMBER` is set if live owner transfer/escalation should be available.
- A paid Twilio account contains a purchased voice-capable number.
- `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, and the Twilio credentials are available locally for phone provisioning.
- An ElevenLabs agent exists in the ElevenLabs dashboard.

## Twilio Number Provisioning

Use a temporary Twilio number for the first pilot. Set these locally without committing them:

```env
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VOICE_NUMBER=+44...
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
ELEVENLABS_ENVIRONMENT=production
ELEVENLABS_PHONE_LABEL="Business Reception"
```

`TWILIO_VOICE_NUMBER` is the inbound number. It may be the same as `TWILIO_FROM_NUMBER`, which remains the SMS sender configuration.

Check the current remote assignment without changing anything:

```bash
npm run elevenlabs:phone:check
```

Import the Twilio number when missing and assign it to the configured agent:

```bash
npm run elevenlabs:phone:configure
```

The configure command is intentionally explicit because importing a number allows ElevenLabs to update its Twilio voice routing. It masks phone numbers in output and never prints API keys or Twilio tokens.

## Caller ID

ElevenLabs provides `{{system__caller_id}}` automatically for voice calls. The prompt uses it only as a suggested contact number and still asks the caller to confirm it. Matching caller ID never replaces SMS verification for amendments or cancellations.

## Human Transfer

Add ElevenLabs' `Transfer to Human` system tool to the agent. Configure a phone-number rule using `OWNER_PHONE_NUMBER` in E.164 format with this condition:

```text
Transfer when the caller has a complaint, asks for a person, has a large-party request, repeatedly fails verification, or the receptionist cannot confidently handle the request.
```

Use the native Twilio integration so conference transfers and warm transfer messages are supported. Keep the existing `escalate_call` webhook tool attached: it decides whether transfer is appropriate and provides the configured destination, while the system transfer tool performs the real call transfer.

## Environment Variable

Create a dynamic variable in ElevenLabs with:

```text
Label/name: voice_api_secret
Type: String
Environment/reference: production
```

Set its value to the same value as the app’s `VOICE_API_SECRET`.

The ElevenLabs dashboard should show this reference for the variable:

```text
{{system__env_voice_api_secret}}
```

The manifest uses this header on every tool request:

```json
"X-Voice-Api-Secret": { "env_var_label": "voice_api_secret" }
```

Treat this value as sensitive. If it is exposed, rotate `VOICE_API_SECRET` in Vercel, redeploy, then update the ElevenLabs variable to the new value.

## Base URL

Replace every `{{APP_BASE_URL}}` value with the deployed app URL, for example:

```text
https://purple-olive-ai-receptionist.vercel.app
```

Do not include a trailing slash.

You can generate a production-ready manifest with URLs already rendered:

```bash
APP_BASE_URL="https://purple-olive-ai-receptionist.vercel.app" npm --silent run elevenlabs:render-tools
```

To write it to a local file for easier copy/paste:

```bash
APP_BASE_URL="https://purple-olive-ai-receptionist.vercel.app" \
ELEVENLABS_TOOLS_OUTPUT="/tmp/elevenlabs-tools.json" \
npm --silent run elevenlabs:render-tools
```

The rendered file still keeps `X-Voice-Api-Secret` pointing at `voice_api_secret`, so the ElevenLabs environment variable remains the source of truth for auth.

## Tool Creation Options

### Dashboard

1. Open the ElevenLabs agent.
2. Generate rendered tools with `npm run elevenlabs:render-tools`.
3. Add a server/webhook tool for each item in the rendered manifest.
4. Copy the tool name, description, method, URL, headers, and request body schema.
5. Attach all tools to the receptionist agent.
6. Paste the prompt from `agent-system-prompt.md` into the agent system prompt.

### API

The manifest stores each tool as a `tool_config`. To create tools through the ElevenLabs API, post each tool one at a time:

```bash
curl -X POST "https://api.elevenlabs.io/v1/convai/tools" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"tool_config": { ... }}'
```

Use the individual `tool_config` objects from the rendered manifest as the request body value.

## Recommended Tool Order

1. `get_business_context`
2. `check_booking`
3. `create_booking`
4. `find_bookings`
5. `request_booking_verification`
6. `verify_booking`
7. `amend_booking`
8. `cancel_booking`
9. `escalate_call`

## Smoke Test Script

After the app is deployed and tools are configured:

1. Ask: “Where are you and do you have parking?” The agent should answer from business context.
2. Ask to book a table for 4 during opening hours. It should create a confirmed booking.
3. Ask to book for 9 people. It should create a pending approval booking, not promise confirmation.
4. Ask to change an existing booking. It should find the booking, send an SMS code, verify the code, then amend it without speaking internal IDs or tokens.
5. Ask to cancel an existing booking. It should require a fresh cancellation-scoped SMS verification before cancelling it.
6. Make a complaint. It should escalate rather than trying to resolve sensitive issues itself.

## Important Notes

- Keep `VOICE_API_SECRET` private and rotate it if exposed.
- Booking amendments and cancellations require `TWILIO_SMS_ENABLED=true` with valid Twilio SMS credentials.
- Do not route the real restaurant phone number until staging calls pass.
- A verified Twilio caller ID supports outbound calls only; inbound calling requires a number purchased in the Twilio account.
- The backend remains the source of truth; ElevenLabs should only call tools.
