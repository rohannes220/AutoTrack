# 2026-12-14: Edit a vehicle and change its owner (US-04)

## Goal

Finish US-04 in the UI: "A mechanic can create and edit a vehicle record" and "link a vehicle to
a customer". The API already had `PATCH /api/vehicles/:vehicleId`; the Vehicles tab had no way to
use it. Branch `feature/edit-vehicle`.

## Prompt

One prompt: add `api.updateVehicle`, an Edit button per Vehicles row, an edit mode for
`VehicleForm` that sends only changed fields, Vitest and Playwright tests first, no backend changes
unless a test found a bug, and no vehicle Delete (the PRD has none).

## What changed

- `frontend/src/services/apiClient.js`: `updateVehicle(id, changes)` PATCHes
  `/api/vehicles/:id` (id encoded) and returns the vehicle, like `updateCustomer`.
- `frontend/src/components/VehicleForm.jsx`: with a `vehicle` prop it is the "Edit vehicle" form,
  prefilled (a stored color is matched to the list case-insensitively), and sends only the changed
  fields with `api.updateVehicle`, then calls `onSaved`. Make, model and plate are compared trimmed,
  and the plate ignoring case, because the server normalizes them. With no changes, Save just closes
  the form. Without the prop it is still the "New vehicle" form. Same year limits and color list.
- `frontend/src/components/VehiclesTab.jsx`: an Actions column with an Edit button per row in a
  `.row-actions` cell (`aria-label` "Edit 2018 Toyota Corolla (CA 8ABC123)", using `vehicleLabel`
  so the name is unique even for two cars of the same model). One edit form at a time (`editing`
  state, as in `CustomersTab`). Saving replaces the row, so the owner name and color dot update.

## Tests

- Red commit: 16 new frontend tests failed (apiClient, `VehicleForm` edit mode,
  `VehiclesTab.edit.test.jsx`), and the new `e2e/edit-vehicle.spec.js` failed waiting for the Edit
  button.
- Backend: the PATCH integration tests already covered 401, 403 (customer token), 404 and the 409
  duplicate plate, so none were added and the backend is unchanged.
- Green: `npm run lint`, `npm run format:check`, `npm run typecheck` clean; backend 402 passed,
  frontend 171 passed, E2E 4 passed.

## Problems

- None blocking. The E2E spec edits a seeded vehicle (2017 Ram 1500, TX RAM1500) and moves it to
  Sage Allen, who owns no vehicles, so it doesn't affect the repair-status spec's data.
