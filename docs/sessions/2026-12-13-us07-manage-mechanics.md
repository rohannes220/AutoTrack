# 2026-12-13: US-07 addition: manage mechanic accounts

## Goal

Let any logged-in mechanic add, edit, and delete mechanic accounts, resolving the PRD §12 admin-role question (no admin role). Plan: `docs/plans/us07-manage-mechanics.md`.

## Prompts used

1. `/add-feature US-07 addition: mechanics can add, edit and delete mechanic accounts.` The prompt gave the PRD changes (§12 resolved, US-07 criteria, three §8 endpoints) and six acceptance criteria, said to follow the customer create/edit/delete code, and asked for one red and one green commit per criterion, backend first.
2. "also if i do a delete make sure it asks to confirm" (taken as plan approval; the confirmation step was already criterion F3, and a test checks that clicking Delete alone never calls the API).

## What changed

- **Docs:** PRD §12 (resolved: no admin role), US-07 criteria, and §8 rows for `POST /api/mechanics`, `PATCH /api/mechanics/:mechanicId`, and `DELETE /api/mechanics/:mechanicId`.
- **Backend:** `mechanicService.js` gains `createMechanic` (bcrypt temporary password, 409 on duplicate email), `updateMechanic` (name/position/email allowlist), and `deleteMechanic` (409 if assigned to any repair, 400 for your own account, 404 for unknown ids). Controller and routes wired under the existing mechanic-only router.
- **Frontend:** `MechanicForm.jsx`, `MechanicEditForm.jsx`, and in `MechanicsTab.jsx` an Add mechanic button, plus Edit and Delete buttons on each card. Delete shows an in-card confirmation (`role="alertdialog"`) with Confirm and Cancel; refusals show the server's message on the card. `apiClient` gains `createMechanic`, `updateMechanic`, and `deleteMechanic`.

## Test results

- Baseline: backend 297, frontend 128, all passing.
- Final: backend 21 suites, 335 tests passed; frontend 16 files, 140 tests passed; E2E 3 passed. `npm run lint` and `npm run format:check` are clean, and the frontend build succeeds.
- `mechanicService.js` coverage: 96.9% statements.
- Every red commit was run and failed for the expected reason. B5 (access and no password-hash leak) passed on its first run because the router-level role guard already existed. It was verified by temporarily removing `requireRole` (3 failures) and by returning the whole document (leak test failed), then restored.

## Problems and notes

- **Found mid-cycle:** the first self-delete check compared the URL id with the token's `sub` as strings. An uppercase id still matched the same ObjectId, so a mechanic could delete themselves. A failing test was written first, then the fix compares the stored `_id` after lookup.
- One `git commit` failed with "index.lock write error: Operation timed out" (the main `.git` is under `~/Desktop`, which may be iCloud-synced). No lock was left behind, and the retry succeeded.
- Follow-ups: a deleted mechanic's JWT stays valid until it expires; the duplicated field validation in `customerService` and `mechanicService` could be shared; CLAUDE.md still says the §12 admin-role question is unresolved.
