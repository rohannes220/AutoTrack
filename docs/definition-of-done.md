# Definition of Done

A change (user story, fix, or chore) is done only when every item below that applies is true.

## Scope

- [ ] It implements a user story or acceptance criterion in `docs/PRD.md`, or a fix to existing behavior. It adds no feature the PRD doesn't ask for.
- [ ] Every acceptance criterion it covers has a passing test.
- [ ] Nothing depends on the open admin-role question (PRD §12) unless the team has settled it.

## Tests and TDD

- [ ] It followed red-green-refactor: a failing-test commit (`test(...): red - ...`) comes before the implementation commit (`feat(...): green - ...`).
- [ ] Backend logic has Jest unit tests; endpoints have Supertest integration tests; UI changes have Vitest + React Testing Library tests; cross-role flows are covered by Playwright where relevant.
- [ ] Backend service coverage stays at 80% or more.
- [ ] No partner's tests were changed just to make code pass.

## Quality

- [ ] `npm run lint`, `npm run format:check`, and `npm run typecheck` pass.
- [ ] `npm test` passes (and `npm run test:e2e` when the change touches a user flow).
- [ ] The code follows the layering in CLAUDE.md (`routes` -> `controllers` -> `services` -> `models`) and its coding conventions.
- [ ] Every new form input has an accessible label.

## Security

See [security.md](security.md) for the reasoning behind each item.

- [ ] Every new endpoint uses `requireAuth` and `requireRole`, matching the role in PRD §8.
- [ ] Customer-facing data is filtered on the server by the authenticated customer's ID (`req.user.id`). A client-supplied customer ID never widens access.
- [ ] Integration tests cover no token (401), wrong role (403), and, for customer data, another customer's record (404 with no data).
- [ ] All input is validated on the server: expected types only, unknown keys and keys starting with `$` rejected, IDs checked before querying. No query is built from a raw request object.
- [ ] Errors go through the centralized error handler; 5xx responses don't leak stack traces or internals.
- [ ] No secrets, tokens, or real credentials in code, tests, logs, or commits (`.env*` stays untracked except `.env.example`), and the Gitleaks CI job passes.
- [ ] Passwords are stored only as bcrypt hashes and are never returned by the API or logged.
- [ ] Any new dependency is needed by a user story, and `npm audit --omit=dev --audit-level=critical` reports no critical advisories.

## Review and docs

- [ ] It's on a `feature/`, `fix/`, `docs/`, or `test/` branch with Conventional Commit messages.
- [ ] The PR says `Closes #<issue>`, notes what was AI-assisted, and has CI green.
- [ ] The partner reviewed the PR, and the Claude review comment's Logic and Risks findings were addressed or answered.
- [ ] Docs were updated where behavior or commands changed (README, PRD if a decision was made), and a session log is in `docs/sessions/`.
