# 2026-12-09: Mechanic dashboard

## Goal

Build the mechanic dashboard (Repairs, Vehicles, Customers, Mechanics tabs) and the backend it needs, using TDD and small commits, without the login page or seed script. Plan: `docs/plans/mechanic-dashboard.md`.

## Prompts used

1. "Build the mechanic dashboard, skipping the login page for now. Follow CLAUDE.md: TDD with failing tests committed first, small commits, don't push. Don't write a seed script; my teammate is doing that. Show me a plan before writing code." The prompt specified a `WorkOrder` model (Oil Change / Engine / Tires; Pending / In Progress / Delayed / Done), Mechanic/Vehicle/Customer fields, status rules, mechanic-only API, a four-tab dashboard, and a hardcoded token from `.env.local`.
2. Clarifying answers (Claude flagged conflicts with the PRD and open PRs #6/#8 before planning):
   - Use the PRD `Repair` model, not `WorkOrder`.
   - Statuses Pending / In Progress / Completed (as in PR #6).
   - Branch `feature/mechanic-dashboard` from the PR #8 branch; don't commit to the teammate's branch.
   - Mechanic optional at creation (unassigned repairs); update the PRD.
   - No GitHub issue; repair numbers `WO-0001`.
3. "yeah do it" (plan approved), then "Looks good, go ahead with the frontend." after the backend review pause.

## What changed

- **Docs:** plan; PRD US-05/§7/§8 updated (mechanic optional, `WO-0001`, status rules, `GET /api/repairs`, active count on `GET /api/mechanics`).
- **Backend:** removed `Mechanic.assignedRepairs`; `services/repairRules.js` (status rules); `Repair` and `Counter` models; `POST/GET/PATCH /api/repairs`; `POST/GET /api/customers` (bcrypt temporary password); `GET /api/mechanics` with `activeRepairs`. New helpers live in new files (`utils/validateRepair.js`, `tests/helpers/repairFixtures.js`) to avoid conflicts with PR #8.
- **Frontend:** `services/apiClient.js` (dev token from `VITE_MECHANIC_TOKEN`), `pages/DashboardPage.jsx` (ARIA tabs), Repairs tab (count cards, filters, Assign to me, status dropdown with a confirm before Completed, locked Completed rows, New repair form), Vehicles, Customers, and Mechanics tabs, basic CSS, and `frontend/.env.example`.

## Test results

- Backend: 14 suites, 228 tests passed (116 before this branch). Services line coverage about 96%.
- Frontend: 8 files, 74 tests passed.
- `npm run lint` and `npm run format:check` clean.
- Every red commit was run and failed for the expected reason before its green commit.

## Problems and notes

- The original prompt conflicted with the PRD and the teammate's open PRs (model name, categories, statuses, customer login, vehicle year). Resolved by asking before planning.
- Red phases for brand-new modules include an empty stub, so tests fail on behavior rather than on a missing import.
- `GET /api/repairs?status[$ne]=...` is not parsed into an object by Express 5's simple query parser, so unknown query keys are rejected with 400 instead.
- The machine was heavily loaded earlier (iCloud file sync), which made vitest time out; it recovered before the frontend work.
- Not done: running the app end to end. It needs the teammate's seed data and a signed dev token in `frontend/.env.local` (see `frontend/.env.example`).
- Same session, earlier: Claude Code hooks were added on `chore/claude-hooks` (PR #9); they are not on this branch.
