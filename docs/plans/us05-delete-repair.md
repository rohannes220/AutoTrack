# US-05 addition: delete a repair (work order): plan

## Context
A mechanic can delete a repair that is not Completed. The branch is `feature/us05-delete-repair`, based on `origin/integration` (`81a4c1d`). No GitHub issue, so commits end with `(US-05)`. The criteria were first added to PRD US-05, and the endpoint to §8.

## Access rule
Only mechanics can delete. Customers (including for their own repairs) get 403 and anonymous requests get 401, enforced by the `router.use(requireAuth, requireRole('mechanic'))` guard on `/api/repairs`.

## Cycles (one red + one green per criterion)
| # | Criterion | Tests | Implementation |
|---|---|---|---|
| 1 | Mechanic deletes a Pending or In Progress repair (204) | `backend/tests/integration/repairs.test.js` | `DELETE /:repairId` route, `remove` controller, `deleteRepair` service |
| 2 | A Completed repair cannot be deleted (409) | same | One atomic `findOneAndDelete({ _id, status: trusted($in active) })`, so a repair completed at the same moment is never deleted |
| 3 | Customers get 403 and anonymous users get 401 | same | Already enforced by the router guard: guard test, verified by temporarily removing the guards |
| 4 | Unknown repair returns 404 (malformed id returns 400, like PATCH) | same | Validate the id; if nothing was deleted, return 404 when the repair doesn't exist, otherwise 409 |
| 5 | Repairs tab Delete button with a Confirm/Cancel confirmation | `frontend/src/components/RepairsTab.delete.test.jsx`, `frontend/src/services/apiClient.test.js` | `api.deleteRepair`; a `DeleteConfirmation` alertdialog in `RepairsTab`, modelled on `MechanicsTab` from `feature/us07-manage-mechanics` |

## Out of scope
- Deleting Completed repairs
- Reusing deleted repair numbers (the counter only increases)
- New E2E specs (the existing E2E specs still pass)
