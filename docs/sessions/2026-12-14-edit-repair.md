# 2026-12-14: Edit a work order (US-05)

## Goal

Finish US-05 in the UI: "A mechanic can update the assigned mechanic, category, description,
estimated cost, dates, optional notes, and status." The API already had
`PATCH /api/repairs/:repairId`; the Repairs tab only had the status dropdown and "Assign to me".
Branch `feature/edit-repair`.

## Prompt

One prompt: an Edit button on every non-Completed repair, an edit mode for `RepairForm` that sends
only changed fields with `api.updateRepair`, the row and count cards updating after saving, Vitest
and Playwright tests first, and no backend changes unless a test found a bug.

## What changed

- `frontend/src/components/RepairForm.jsx`: with a `repair` prop it is the
  "Edit work order WO-0002" form. It is prefilled with category, description, estimated cost, both
  dates, notes, the assigned mechanic (Unassigned plus every mechanic from `api.listMechanics()`)
  and a new Status select. The vehicle is shown in a read-only input, and the vehicle list isn't
  loaded. Only changed fields are sent; Unassigned is sent as `mechanic: null` and a cleared note as
  `''`, which is what `validateRepair.js` accepts. Saving with no changes just closes the form.
  Choosing Completed asks for confirmation first, like the status dropdown in the table, because
  Completed is final. Without the prop it is still the "New repair" form.
- `frontend/src/components/RepairsTab.jsx`: an Edit button (`aria-label`
  "Edit work order WO-0002") in the `.row-actions` cell of every non-Completed repair; Completed
  repairs keep the Locked badge only. One edit form at a time (`editing` state, as in
  `CustomersTab`). Saving replaces the row, so the count cards recompute. Deleting the repair being
  edited closes its form.

## Tests

- Red commit: 19 new frontend tests failed (`RepairsTab.edit.test.jsx`,
  `RepairForm.edit.test.jsx`), and the new `e2e/edit-repair.spec.js` failed waiting for the Edit
  button. New test files were used so the existing Repairs tests stayed untouched.
- Backend: the PATCH integration tests already covered 401, 403 (customer token, even for their own
  repair), 404, the no-mechanic rule and changing a Completed repair, so none were added and the
  backend is unchanged. Both rule violations return 409 (not 400), and the UI tests use the server's
  real messages.
- Green: `npm run lint`, `npm run format:check`, `npm run typecheck` clean; backend 402 passed,
  frontend 192 passed, E2E 5 passed.

## Problems

- None blocking. The E2E spec edits seeded WO-0006 (Riley Chen's Tesla), which no other spec uses.
  The table shows neither description nor cost, so the spec reloads and reopens the form to confirm
  the server saved both.
