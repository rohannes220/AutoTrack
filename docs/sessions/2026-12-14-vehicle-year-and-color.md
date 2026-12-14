# 2026-12-14: Vehicle year range and color list (US-04)

## Goal

Restrict a vehicle's model year to 2000-2026 and its color to a fixed list, on branch
`feature/addressing-car-adding-issues`.

## Prompt

One prompt describing both rules, the files to change (PRD, `usStates.js`, `validate.js`,
`Vehicle.js`, `VehicleForm.jsx`, seed data), the test cases (years 1999, 2000, 2026, 2027, -5;
colors "Blue", "blue", "Sparkly", "Other", empty, non-string), and the red/green commit order.

## What changed

- `docs/PRD.md`: two new US-04 acceptance criteria.
- `backend/src/utils/usStates.js`: `FIRST_MODEL_YEAR` replaced by `MIN_MODEL_YEAR` (2000) and
  `MAX_MODEL_YEAR` (2026).
- `backend/src/utils/vehicleColors.js` (new): `VEHICLE_COLORS`.
- `backend/src/utils/validate.js`: year range check; color matched case-insensitively against the
  list and stored with its capitalization.
- `backend/src/models/Vehicle.js`: `min`/`max` on `year`, `enum` on `color`.
- `frontend/src/utils/vehicleColors.js` (new) and `VehicleForm.jsx`: color `<select>`, year input
  `min=2000 max=2026`. The form already showed the server's error message; it is now tested.
- `e2e/repair-status.spec.js`: picks the color from the select instead of typing it.
- Seed data already met both rules; a new seed test keeps it that way.

## Tests

- Red commit: 25 new or changed tests failed (23 backend, 2 frontend), all for the new rules.
- Green: `npm run lint`, `npm run typecheck`, `npm run format:check` clean; backend 402 passed,
  frontend 155 passed, E2E 3 passed.

## Problems

- Existing tests encoded the old rule (1886 to next year): "accepts next year as a model year" and
  the "year before 1886" / "more than one year ahead" cases. They were replaced because the
  requirement changed, not to make code pass.
