# 2026-12-13 — Patrick's sprint items and integration

## Goal

Catch up Patrick's Thu–Sat items from the 12/9 meeting notes and start Sunday's integration: skills, seed script, customer CRUD (US-03), customer repair view (US-06), customer frontend, login timing fix, Playwright E2E, README.

Branch: `integration`, built on `feature/mechanic-dashboard` (which already contains US-01, US-02 and Rohan's dashboard work) plus `chore/claude-hooks`.

## How it was done

Claude (Opus) in a cloud workspace, working from the meeting notes, PRD, CLAUDE.md and the existing code. Same TDD convention as before: red commit (tests + empty stub where useful), then green, with partner tests left alone except for one change called out below.

## What changed

| Area | Change |
| --- | --- |
| Integration | Merged `chore/claude-hooks`. Copied `.claude/skills/add-feature`, `.mcp.json` and `docs/hw5/` from Patrick's fork. The fork's US-04/US-02 feature code was **not** merged: the team branch already implements both, and the two versions would conflict. |
| Skills | New `/seed-db` skill. Skills and hooks are now listed in CLAUDE.md. |
| US-03 | `GET /api/customers?search=`, `GET/PATCH/DELETE /api/customers/:id`. Delete returns 409 while the customer still owns vehicles. PRD §4 and §8 updated. |
| US-06 | `GET /api/me/repairs` and `/api/me/repairs/:id`, scoped to the token's customer id; internal notes are hidden from customers. |
| Seed | `npm run seed`: 5 mechanics, 20 customers, 20 vehicles, 22 repairs (PRD §7 counts), demo logins for both roles. |
| Frontend | Login page for both roles, `AuthProvider` (session in `sessionStorage`, auto-logout on 401), role routing, My vehicles page, repair details page, and customer search/edit/delete in the Customers tab. |
| Security | Login timing leak fixed: unknown emails are compared against a dummy bcrypt hash. |
| E2E | `e2e/repair-status.spec.js` + `backend/scripts/e2e-server.js` (seeded in-memory MongoDB on port 3101, web on 5174). |
| Docs | README with setup, the seed command and demo logins. |

## Decisions to confirm with Rohan

1. **Seed counts:** the meeting notes said "about 3 mechanics, 6 customers, 10 vehicles, 12 work orders", but PRD §7 and US-07 ("the five seeded mechanics") say 5/20/20. The seed follows the PRD.
2. **Changed partner test:** `DashboardPage.test.jsx` › App now saves a mechanic session before rendering, because the dashboard is behind login (commit `850f541`). Only the setup changed; the assertions are the same.
3. **Customer delete** is not in the PRD originally; the notes asked for it, so the rule (409 while vehicles remain) was added to the PRD.
4. Rohan's notes mark **work order delete** and **mechanic CRUD** as done, but `feature/mechanic-dashboard` only has repair create/list/update and `GET /api/mechanics`. If that work is on an unpushed branch, it still needs merging. (`GET /api/mechanics/:mechanicId/repairs` was also missing; it was added later in this session, see below.)

## Test results

| Suite | Result in this session |
| --- | --- |
| Frontend (Vitest) | 123/123 passing (74 existing + 49 new) |
| Backend unit tests that don't need MongoDB (`repairRules`, `requireAuth`, `requireRole`, `seedData`, `loginTiming`) | 62/62 passing |
| Backend DB-backed tests (integration, `authService`, `vehicleService`) | **Not run.** The cloud workspace could not download a MongoDB binary for `mongodb-memory-server`. |
| Playwright E2E | **Not run**, for the same reason. |
| Lint | Clean |
| Frontend production build | Builds |

Red/green for the new DB-backed tests (`customersManage`, `meRepairs`, `seed`) was therefore not observed in this session. Run `npm test` and `npm run test:e2e` locally before merging.

## Follow-up the same morning

| Area | Change |
| --- | --- |
| US-07 | `GET /api/mechanics/:mechanicId/repairs` (PRD §8): the mechanic's public details plus every assigned repair in all statuses; 404 for unknown ids, mechanic-only. Red `mechanicRepairs.test.js`, then green. |
| Frontend | Each card in the Mechanics tab has a View repairs toggle that loads that mechanic's repairs. New tests in `MechanicsTab.repairs.test.jsx`; Rohan's `MechanicsTab.test.jsx` is unchanged and passes. |
| CI | `.github/workflows/ci.yml`: lint + format check + frontend tests + build, backend tests with coverage (cached MongoDB binary), then Playwright E2E with the report uploaded on failure. |

After the follow-up: frontend 128/128, runnable backend unit tests 62/62, lint and Prettier clean. `npm ci --dry-run` confirms the lock file is in sync. The new backend integration tests were not run here, for the same MongoDB reason as above; the CI workflow will run them on the PR.

## Problems

- No MongoDB binary in the cloud workspace (download host blocked), so DB tests and E2E could not run.
- `findAllByText` resolved before the refresh finished in one new portal test; fixed with `waitFor` (`d28737b`).
- The React hooks lint rule flagged `setState` inside an effect in `CustomerPortal`; changed to a reload-key pattern that matches the existing tabs.
