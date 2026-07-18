# Local Development

## Environment

Create local environment files from the example:

```bash
cp .env.example .env
cp .env.example .env.local
```

Prisma reads `.env` when running CLI commands. Next.js reads `.env.local` when running the app.

Set local admin credentials before opening the dashboard:

```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change_me
ADMIN_AUTH_SECRET=replace_with_a_long_random_secret
```

Use a unique strong password and a long random secret outside local development.

Keep real SMS sending disabled locally unless you are deliberately testing Twilio:

```env
TWILIO_SMS_ENABLED=false
```

Set a local voice tool secret before testing `/api/voice/*` routes:

```env
VOICE_API_SECRET=local_voice_secret
BOOKING_VERIFICATION_SECRET=local_booking_verification_secret
```

OTP amendment/cancellation tests that send real messages additionally require `TWILIO_SMS_ENABLED=true`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`. Keep SMS disabled for normal local tests; unit tests use an in-memory sender.

## PostgreSQL

For macOS with Homebrew:

```bash
brew install postgresql@16
brew services start postgresql@16
createdb purple_olive
```

Use this local connection string:

```env
DATABASE_URL=postgresql://localhost:5432/purple_olive
```

If Postgres was installed with a specific username/password, update `DATABASE_URL` accordingly.

## Database Schema

Apply migrations:

```bash
npx prisma migrate dev
```

Regenerate Prisma Client after schema changes:

```bash
npm run db:generate
```

## Run The App

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000/admin/bookings
```

Sign in with the configured admin credentials. The admin page will show no bookings until records are created through `POST /api/bookings`.
