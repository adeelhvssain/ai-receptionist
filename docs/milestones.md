# Milestones

## Phase 1: Booking Core

- Add configurable business profile for SaaS-style reuse.
- Create database schema for customers, bookings, approvals, call logs, and SMS logs.
- Implement booking validation rules.
- Implement capacity-aware booking windows.
- Implement booking persistence for confirmed and pending-approval bookings.
- Implement create, amend, cancel, approve, and decline logic.
- Add automated tests for opening hours, large parties, and special-event dates.

## Phase 2: Admin Dashboard

- Add booking calendar/list view.
- Add bookings-by-date API for the dashboard.
- Add pending approval queue.
- Add approve and decline actions for pending bookings.
- Add approve, decline, edit, and cancel actions.
- Add dashboard approve/decline controls.
- Add dashboard booking creation form.
- Add dashboard cancellation controls.
- Add dashboard edit controls.
- Add simple authentication.

## Phase 3: Twilio SMS

- Add SMS message persistence and queued notification records.
- Add Twilio client.
- Add guarded queued SMS dispatch.
- Send SMS confirmation for confirmed bookings.
- Send pending, approved, declined, amended, and cancelled SMS updates.
- Store outbound SMS logs.

## Phase 4: ElevenLabs Voice Agent

- Add authenticated backend voice tool endpoints.
- Add ElevenLabs tool manifest and receptionist prompt.
- Configure ElevenLabs agent prompts and tools.
- Connect tools to backend API endpoints.
- Add SMS OTP verification for voice amendments and cancellations.
- Hide internal booking IDs, challenge IDs, tokens, and customer contact data from spoken responses.
- Test standard booking, approval booking, FAQ, cancellation, amendment, and escalation flows.

## Phase 5: Twilio Phone Routing

- Purchase, port, or forward the restaurant number into Twilio.
- Add idempotent Twilio number import and ElevenLabs agent-assignment checks.
- Connect a purchased Twilio number to ElevenLabs using the native integration.
- Use confirmed caller ID as convenience data without replacing SMS verification.
- Configure the ElevenLabs human-transfer system tool for owner handoff.
- Add call status callbacks and logs.
- Verify Twilio webhook signatures.
- Add admin call log view.

## Phase 6: Production Hardening

- Add deployment readiness checks and production runbook.
- Add Vercel deployment checklist and smoke verification.
- Add observability and alerting.
- Add admin audit logs for booking changes.
- Add rate limiting for public booking, voice, and Twilio endpoints.
- Add backup/export for daily bookings as CSV.
- Add GDPR/privacy policy handling for call logs and customer data.

## Suggested Build Order

1. Build booking rules without voice.
2. Build dashboard around those rules.
3. Add SMS confirmations.
4. Add ElevenLabs tool calls.
5. Add Twilio phone routing.
6. Pilot during quieter hours before going fully live.
