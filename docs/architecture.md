# Architecture

## Recommended MVP Architecture

```text
Customer phone call
  -> Twilio phone number
  -> ElevenLabs voice agent
  -> App API tools/webhooks
  -> PostgreSQL database
  -> Twilio SMS confirmation
  -> Admin dashboard
```

## Core Principle

The app owns booking state and business logic. ElevenLabs should not be the source of truth; it should call app APIs to check availability, create bookings, update bookings, and trigger handoff flows.

The app should also stay business-configurable. Purple Olive is the first tenant, but restaurant details, FAQs, opening hours, approval thresholds, and special-event rules should live behind a `BusinessProfile` so the same product can be reused for another business with configuration changes instead of code rewrites.

## Main Components

### Voice Layer

- ElevenLabs Conversational AI handles speech, intent, and conversation.
- Twilio provides the restaurant phone number, incoming call routing, caller metadata, and SMS.
- ElevenLabs' native Twilio integration assigns the purchased inbound number to the configured agent and supports human transfer.
- `{{system__caller_id}}` can suggest the inbound phone number, but the AI confirms the preferred contact number and never treats caller ID as identity verification.

### Backend API

Responsible for:

- Validating booking requests.
- Creating confirmed or pending bookings.
- Searching bookings for amendment/cancellation.
- Applying special-date and large-party rules.
- Applying rough capacity checks across overlapping table-duration windows.
- Sending SMS confirmations.
- Recording call events and handoff reasons.

Suggested endpoints:

- `POST /api/bookings/evaluate`
- `POST /api/bookings`
- `GET /api/health`
- `GET /api/monitoring/summary`
- `GET /api/admin/bookings?date=YYYY-MM-DD`
- `PATCH /api/admin/bookings/:id`
- `POST /api/admin/bookings/:id/approve`
- `POST /api/admin/bookings/:id/decline`
- `POST /api/admin/bookings/:id/cancel`
- `POST /api/voice/check-booking`
- `GET /api/voice/context`
- `POST /api/voice/create-booking`
- `POST /api/voice/find-bookings`
- `POST /api/voice/amend-booking`
- `POST /api/voice/cancel-booking`
- `POST /api/voice/escalate`
- `POST /api/admin/sms/dispatch`
- `POST /api/twilio/status-callback`
- `POST /api/admin/bookings/:id/approve`
- `POST /api/admin/bookings/:id/decline`
- `POST /api/admin/bookings/:id/cancel`
- `PATCH /api/admin/bookings/:id`

### Admin Dashboard

Responsible for:

- Protecting admin pages and admin API routes behind signed-session authentication.
- Viewing bookings by date.
- Filtering confirmed, pending, cancelled, and declined bookings.
- Approving or declining pending bookings.
- Cancelling active bookings.
- Editing booking details.
- Exporting daily bookings as CSV for backup and operational handover.
- Seeing call notes and escalation reasons.
- Viewing recent Twilio call logs during rollout and support.
- Viewing admin audit logs for booking changes.

### Database

Initial entities:

- `Booking`
- `Customer`
- `CallLog`
- `SmsMessage`
- `BookingVerification`
- `ApprovalRequest`
- `RestaurantRule`

SMS notifications are first persisted as queued `SmsMessage` records. Dispatch is explicit and requires `TWILIO_SMS_ENABLED=true`; successful sends store provider message IDs and failures are marked without losing booking state.

Booking verification codes are sent directly through Twilio during an active call rather than through the queued booking notification pipeline. Only a keyed code hash, random salt, expiry, attempt count, and one-use token hash are persisted; plaintext verification codes and tokens are never stored.

Voice tool endpoints are protected with a shared `VOICE_API_SECRET` supplied through the `X-Voice-Api-Secret` tool header. ElevenLabs should call these endpoints rather than receiving direct database access.

Voice amendments and cancellations require a short-lived verification token scoped to the booking and intended action. Tokens are consumed atomically before mutation and cannot be reused for another booking or action.

Twilio call status callbacks are verified with `X-Twilio-Signature` and persisted as `CallLog` records for operational visibility before live phone routing.

Public booking endpoints, voice tool endpoints, and Twilio callback endpoints are protected with per-client rate limits. The MVP limiter is in-memory per running app instance; production multi-instance deployments should move the same policy to a shared store such as Redis/Upstash before meaningful traffic.

Admins can inspect recent call logs at `/admin/call-logs` and recent admin audit logs at `/admin/audit-logs`; both pages are protected by the same signed-session middleware as booking management.

Admin booking mutations record an `AdminAuditLog` row with the configured admin actor, action, booking id, request IP/user-agent metadata, and a small non-sensitive summary of the booking change.

Daily booking exports are available from the protected dashboard via `/api/admin/bookings/export?date=YYYY-MM-DD`. The export returns CSV with booking time, customer contact, party size, status, approval reasons, notes, creation time, and booking id.

Monitoring summaries are available from `/api/monitoring/summary` with a separate `MONITORING_API_SECRET` bearer token. The response contains aggregate booking, SMS, call, runtime, and alert signals without exposing customer names or phone numbers.

ElevenLabs setup assets live in `docs/elevenlabs`: the tool manifest describes the server/webhook tools, and the starter system prompt documents how the agent should orchestrate them.

The phone provisioning CLI performs a read-only remote assignment check by default. Its explicit apply mode imports a purchased Twilio number into ElevenLabs when needed and assigns the configured agent/environment without logging credentials or full phone numbers.

Capacity checks are enforced in the booking create and amend use cases. The app loads active bookings for the requested business date, counts overlapping confirmed, pending-approval, and needs-follow-up bookings within the configured table duration, and marks the request as pending approval when the projected party size exceeds approximate capacity.

## Booking Statuses

- `pending_approval`
- `confirmed`
- `cancelled`
- `declined`
- `needs_follow_up`

## SMS Messages

Examples:

- Confirmed: "Your table at Purple Olive Liverpool is confirmed for {date} at {time} for {partySize}. Reply or call us if you need to change anything."
- Pending: "Thanks for your booking request at Purple Olive Liverpool for {date} at {time}. We’ll confirm shortly."
- Cancelled: "Your Purple Olive Liverpool booking for {date} at {time} has been cancelled."

## Deployment Notes

- Twilio and ElevenLabs webhooks must use HTTPS.
- `/api/health` reports whether required runtime configuration is present.
- Twilio webhook requests should be verified before being trusted.
- Secrets must be stored as environment variables.
- Call recordings/transcripts should be treated as sensitive personal data.
- Admin dashboard must require authentication before launch.

## Important Integration Notes

- ElevenLabs currently supports connecting Twilio phone numbers for inbound and outbound calls.
- Inbound calls require a number purchased in the Twilio account; verified caller IDs are outbound-only.
- Human transfer is performed by ElevenLabs' `transfer_to_number` system tool after the app's `escalate_call` tool confirms that transfer is appropriate.
- Twilio incoming voice webhooks include call metadata and can route calls to an application.
- ElevenLabs/Twilio call metadata can include caller ID-style information, but the booking flow should still confirm the best contact number before sending SMS.
