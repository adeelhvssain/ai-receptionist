# Local Development

## Environment

Create local environment files from the example:

```bash
cp .env.example .env
cp .env.example .env.local
```

Prisma reads `.env` when running CLI commands. Next.js reads `.env.local` when running the app.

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

The admin page will show no bookings until records are created through `POST /api/bookings`.
