# Development Workflow

## Professional Defaults

The project should be developed as if it will become a production SaaS:

- Feature branches for every change.
- Pull requests into `main`.
- CI must pass before merge.
- Tests added with behaviour changes.
- Tagged semantic releases.
- Dependabot keeps Python and GitHub Actions dependencies visible.
- Secrets kept out of Git.

## Required Checks

CI runs on pushes and pull requests:

- ESLint.
- Prettier formatting check.
- TypeScript strict type checking.
- Vitest with coverage.
- npm audit blocking high and critical advisories.
- Next.js production build.
- Production deploy verification with `npm run deploy:verify`.

The initial coverage threshold is 85%. Increase it over time as the codebase grows.

Pull requests use `.github/pull_request_template.md` so each change records summary, tests, and high-risk areas.

## Branch Naming

- `feature/booking-core`
- `feature/admin-dashboard`
- `feature/twilio-sms`
- `fix/booking-approval-rules`
- `release/v0.1.0`

## Release Process

1. Ensure `main` is green.
2. Update docs and version metadata if needed.
3. Create a semantic version tag.
4. Push the tag.
5. Let the release workflow create the GitHub release.

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Test Strategy

Add tests at the smallest useful layer:

- Pure unit tests for booking rules.
- API tests for backend endpoints.
- Integration tests for Twilio/ElevenLabs webhook handling using mocked signatures/payloads.
- End-to-end smoke tests once the admin dashboard exists.

Real Twilio and ElevenLabs calls should not run in normal CI. Use mocked clients in CI and reserve live-call checks for controlled staging runs.
