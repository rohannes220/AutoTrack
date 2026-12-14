# Sprint 1 — 12/9 to 12/12

**Team:** Rohan Kumar, Patrick Tarumbwa
**Sprint goal:** finish the core features for both roles (mechanic CRUD and dashboard, customer CRUD and repair view), add Claude Code hooks and skills, and seed demo data, so that Sunday 12/13 is free for integration.

## Sprint planning (meeting, Wed 12/9)

Source: `Meeting Notes Project 3.pdf` (team meeting notes).

Data model agreed in the meeting: Work order (repair number `WO-0001`, work type, status, date received, expected completion, vehicle, mechanic, empty until assigned), Mechanic, Vehicle (make, model, color, state, license plate, owner), Customer (name, email, phone).

| Owner | Planned items (Thu 12/10 – Sat 12/12) |
| --- | --- |
| Rohan | Hooks (lint/tests after edits, block bad commits); work order create/edit/delete for mechanics; status updates that reject invalid values, plus assigning a mechanic; mechanic CRUD; mechanic frontend (dashboard of vehicles and work orders, forms for vehicles, work orders and status changes) |
| Patrick | Skills (seed and TDD), listed in CLAUDE.md; seed script with demo logins for both roles; customer CRUD (finishes US-03); customer repair view (`GET` own work orders) with ownership tests; customer frontend (login, My vehicles, repair details) |
| Both | Sun 12/13: merge all PRs and run the full suites; Playwright E2E for each role. Mon–Tue: login timing leak, UI cleanup, README, deploy and demo, submit Tue 12/15 |

## What happened (from the git history)

| Item | Owner | Result |
| --- | --- | --- |
| Pre/PostToolUse hooks, Stop hook script | Rohan | Done 12/9 (`chore/claude-hooks`) |
| Repair create/list/update, status rules, mechanic list, customer create/list, mechanic dashboard frontend | Rohan | Done 12/9 (`feature/mechanic-dashboard`), TDD red/green commits |
| Work order delete, mechanic CRUD | Rohan | Not in Sprint 1 branches; done 12/13 in Sprint 2 (`feature/us05-delete-repair`, `feature/us07-manage-mechanics`) |
| Skills (`/add-feature` v2, `/seed-db`), seed script, customer CRUD, customer repair view, customer frontend, login | Patrick | Slipped past the sprint; done 12/13 on `integration` (PR #11) |
| PR #8 (US-02 RBAC and vehicles) | Patrick, reviewed by Rohan | Merged 12/13 |

**Sprint 1 outcome:** Rohan's planned backend and dashboard work landed on time; work order delete and mechanic CRUD carried into Sprint 2. Patrick's items carried into Sprint 2 and were finished on 12/13. Nothing was merged to `master` during the sprint, so integration started from several unmerged branches.

## Retrospective

**What went well**

- We kept strict TDD: every feature in the sprint has a failing-test commit before its implementation, and the mechanic dashboard (repairs, status rules, vehicles, customers and mechanics tabs) landed with tests in one session on 12/9.
- Agreeing the data model in the planning meeting meant the backend and frontend fit together without rework when we integrated.
- The Claude Code setup paid off: the format/lint and `.env` hooks ran on every edit, and planning in Plan mode before coding caught gaps in the PRD early.

**What didn't go well**

- Patrick's customer-side items (skills, seed, customer CRUD and repair view, customer frontend) slipped past the end of the sprint and were finished a day late, on 12/13. Work order delete and mechanic CRUD also carried over.
- We built branches on top of unmerged branches and merged nothing to `master` during the sprint, so integration on 12/13 was much bigger than planned.
- Our plan items had no GitHub Issues or acceptance criteria, which made "done" harder to check.
- We treated deployment as optional ("if the course requires it"); the Project 3 spec requires it, so it became urgent in Sprint 2.

**What we'll change in Sprint 2**

- Merge in a fixed order and early, one PR per feature with a partner review, instead of stacking branches.
- Check our work against the Project 3 requirements, not only the user stories, and put deployment first.
- Let CI run the full suite, including Playwright, on every PR so integration problems show up before merging.
