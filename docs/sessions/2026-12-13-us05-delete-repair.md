# 2026-12-13: US-05 addition: delete a repair

## Goal

Let a mechanic delete a Pending or In Progress repair (work order) from the API and the Repairs tab, with a confirmation step. Plan: `docs/plans/us05-delete-repair.md`.

## Prompts used

1. `/add-feature US-05 addition: a mechanic can delete a repair (work order).` First add the acceptance criteria to PRD US-05 and `DELETE /api/repairs/:repairId` to §8. Stay on `feature/us05-delete-repair` (based on `origin/integration`). Build the confirmation like `MechanicsTab.jsx` on `feature/us07-manage-mechanics`. One red and one green commit per criterion, backend first, then frontend.
2. "Approved, go ahead." (plan approved)

## What changed

- **Docs:** PRD US-05 has 5 new acceptance criteria, and the §8 table has the DELETE row.
- **Backend:** `DELETE /api/repairs/:repairId` returns 204. Responses: 409 for a Completed repair, 404 for an unknown id, 400 for a malformed id, 401/403 from the existing router guard. `deleteRepair` uses one `findOneAndDelete` with a status filter, so the Completed check can't race with a status change. The `$in` filter is wrapped in `mongoose.trusted` because `sanitizeFilter` is on globally.
- **Frontend:** `api.deleteRepair`. In `RepairsTab`, each non-Completed row has a `Delete WO-xxxx` button. It opens an alertdialog ("Delete work order WO-0001? This can't be undone.") with Confirm and Cancel. Confirm deletes the repair and removes the row (the count cards update too). Cancel closes the dialog. If the delete fails, the server's message is shown.

## Test results

- Baseline: backend 297, frontend 128, all passing.
- Final: backend 304 passed, frontend 134 passed, E2E 3 passed. `npm run lint`, `npm run format:check` and the frontend build are clean. Services line coverage is 96.7%.
- Every red commit was run first and failed for the expected reason: 404 instead of 204 (no route), 204 instead of 409, 409/500 instead of 404/400, and a missing button or `api.deleteRepair`.

## Problems and notes

- Criterion 3 (403/401) already passed because of `router.use(requireAuth, requireRole('mechanic'))`. Instead of a fake red commit, it is a guard test. Registering the DELETE route before the guards made both tests fail (204), and dropping only `requireRole` made the 403 test fail. The file was then restored.
- Criterion 5 has several UI behaviours (button visibility, dialog text, Confirm, Cancel, error). As requested, it got one red and one green commit.
