# Contributing

## Branching

Use short-lived branches from `main`:

- `feature/<short-description>` for product work.
- `fix/<short-description>` for bug fixes.
- `release/<version>` for release preparation when needed.

Do not commit directly to `main`. Open a pull request and keep it green before merging.

## Quality Gates

Every pull request must pass:

- `npm run lint`
- `npm run format`
- `npm run typecheck`
- `npm run test`
- `npm run audit`
- `npm run build`

Tests should be added in the same change as the behaviour they protect. Booking rules, payment/contact flows, approvals, and integrations should not be merged without coverage.

## Local Setup

```bash
npm install
```

For database-backed routes and the admin dashboard, follow `docs/local-development.md`.

Run checks locally:

```bash
npm run lint
npm run format
npm run typecheck
npm run test
npm run audit
npm run build
```

Apply formatting:

```bash
npm run format:write
```

## Releases

Use semantic version tags:

```bash
git tag v0.1.0
git push origin v0.1.0
```

Pushing a `vMAJOR.MINOR.PATCH` tag triggers the release workflow. The workflow reruns all quality gates before publishing a GitHub release.

## Pull Request Expectations

- Keep pull requests focused.
- Explain user-facing behaviour changes.
- Include tests for new behaviour.
- Update docs when business rules or setup steps change.
- Do not commit secrets, production customer data, call transcripts, or `.env` files.
- Use the pull request template and mark any risky booking, customer data, or integration changes.
