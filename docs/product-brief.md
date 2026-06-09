# Product Brief

## Business Context

Purple Olive Liverpool currently receives restaurant calls that are rerouted to the owner's personal phone. Most calls are for table bookings or simple FAQs. Bookings are written manually into a paper calendar and usually confirmed immediately.

The aim is to create an AI receptionist that can answer calls, collect booking details, apply restaurant rules, store bookings digitally, send confirmations, and escalate when human judgement is needed.

## Primary Users

- Customers calling to book, amend, or cancel a table.
- Customers calling with common questions.
- Restaurant owner/admin managing bookings and approvals.

## Core Call Flows

### Standard Booking

1. Customer asks to book a table.
2. AI collects name, date, time, party size, and phone number.
3. System checks opening hours, event rules, approval threshold, and rough capacity.
4. Booking is auto-confirmed if allowed.
5. Customer receives SMS confirmation.

### Approval Booking

1. Customer requests party larger than 8, a special-event date, or a slot that would exceed rough capacity.
2. AI records provisional booking details.
3. AI explains that the restaurant will confirm after review.
4. Owner receives dashboard notification and optional SMS alert.
5. Owner approves or declines.
6. Customer receives SMS update.

### Amendment or Cancellation

1. Customer asks to change or cancel a booking.
2. AI identifies the booking using caller number plus name/date/time confirmation.
3. Standard bookings can be amended or cancelled automatically if rules allow.
4. Large-party or special-event bookings require owner approval.

### FAQ

AI answers common questions directly using approved restaurant facts.

### Human Handoff

AI transfers or escalates calls for:

- Parties larger than 8.
- Complaints.
- Unclear requests.
- Requests outside supported booking/FAQ flows.
- Any situation where caller confidence or intent is low.

## MVP Success Criteria

- Normal booking calls can be completed without owner involvement.
- Dashboard accurately reflects confirmed and pending bookings.
- SMS confirmations are sent for successful bookings.
- Owner can approve or decline pending bookings.
- The AI does not falsely confirm bookings requiring approval.
- The system avoids auto-confirming bookings that would exceed approximate capacity.

## Open Questions

- Should callers be told they are speaking to an AI receptionist at the start of the call?
- What phone number should be used for SMS confirmations?
- Should the existing restaurant number be ported to Twilio, forwarded to Twilio, or replaced by a Twilio number?
- How should owner approvals be notified: dashboard only, SMS, WhatsApp, email, or all?
- What admin login method should be used for the first version?
