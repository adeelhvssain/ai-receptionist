# Purple Olive AI Receptionist

AI phone receptionist for Purple Olive Liverpool, designed to answer common restaurant calls, create table bookings, send SMS confirmations, and hand off sensitive or ambiguous calls to the owner.

## Goal

Replace the current paper-and-personal-phone booking flow with a reliable software-backed receptionist:

1. Customer calls the restaurant number.
2. Twilio receives the call.
3. ElevenLabs handles the voice conversation.
4. The app validates booking rules and stores the booking.
5. Twilio sends SMS confirmation where appropriate.
6. Large parties, complaints, unclear requests, and special-event dates are escalated.

## MVP Scope

- Handle bookings for name, date, time, party size, and phone number.
- Auto-confirm normal bookings.
- Require approval for parties larger than 8.
- Require approval for special-event dates.
- Answer FAQs about address, parking, halal food, takeaway, delivery, and opening hours.
- Support booking amendments and cancellations with short-lived SMS OTP verification.
- Provide a small admin dashboard for viewing, approving, editing, and cancelling bookings.

## Proposed Stack

- App: Next.js + TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Voice: ElevenLabs Conversational AI
- Telephony and SMS: Twilio
- Hosting: Vercel, Render, or Railway for MVP; production can move to a more controlled cloud setup if needed.

## Key Docs

- `docs/product-brief.md` - product goals, user flows, and open questions.
- `docs/business-rules.md` - restaurant-specific booking and FAQ rules.
- `docs/architecture.md` - proposed system architecture and integrations.
- `docs/milestones.md` - staged implementation plan from MVP to production SaaS.
- `docs/local-development.md` - local Postgres, Prisma migrations, and app setup.
- `docs/production-deployment.md` - production environment, migration, and release checks.
- `docs/elevenlabs/setup.md` - voice tools, Twilio number assignment, caller ID, and human transfer.
- `docs/live-routing-runbook.md` - controlled phone pilot, readiness gate, and rollback process.
- `docs/development-workflow.md` - branching, CI, testing, and release practices.
- `CONTRIBUTING.md` - local setup and pull request expectations.

## Quality Checks

```bash
npm run lint
npm run format
npm run typecheck
npm run test
npm run audit
npm run build
```

Twilio/ElevenLabs phone assignment is read-only by default and explicit when applying changes:

```bash
npm run elevenlabs:phone:check
npm run elevenlabs:phone:configure
```

## Development Direction

The booking system should be the source of truth. ElevenLabs is the voice interface, Twilio is the phone/SMS layer, and this app owns business rules, booking state, approval workflows, logs, and admin tools.
