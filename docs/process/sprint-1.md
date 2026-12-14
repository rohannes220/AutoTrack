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

_To fill in together (a few lines each). Keep it honest; graders read this against the commit history._

**What went well**

- _(Rohan)_
- _(Patrick)_

**What didn't go well**

- _(Rohan)_
- _(Patrick)_

**What we'll change in Sprint 2**

- _(agreed action)_
- _(agreed action)_

Points you may want to discuss (observed in the repo, not yet agreed):

- Branches stacked on unmerged branches (`feature/mechanic-dashboard` on `feature/us02-rbac-vehicles`), so `master` stayed behind and integration was larger than planned.
- Plan items without issue numbers made it hard to track what "done" meant; Sprint 2 should use GitHub Issues with acceptance criteria.
- Deployment was planned as "if the course requires it", but the Project 3 spec requires it; it moved to the top of Sprint 2.
