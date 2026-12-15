# 2026-12-14: Colorful UI restyle

## Goal

Give every screen one colorful design (palette, gradient header, tabs, buttons, table cards,
toolbars, status pills) on branch `feature/colorful-ui`, with no text, label, role, or dependency
changes.

## Prompt

One prompt specifying the palette, per-tab layout and component styles, WCAG AA contrast, and the
checks and screenshots to produce.

## What changed

- `frontend/src/index.css`: rewritten around CSS custom properties. Tabs use a two-column grid so
  filters/search sit left and the Add button right; forms, alerts and tables span the full width.
- JSX, classNames and minimal wrappers only:
  - `btn-primary` on the Add / + New repair buttons; `btn-danger` on Delete and Confirm.
  - `<div className="table-card">` around each table (the horizontally scrollable card).
  - `nowrap` on repair numbers, dates and mechanic names; `row-actions` on the Repairs action cell.
  - Repairs: a non-editable status renders with the existing `StatusBadge`; "Locked" is a
    `locked-badge` span; "Unassigned" gets the `muted` class.
  - Vehicles: a decorative `color-dot` span (`aria-hidden`, `data-color`) before the color name.
  - Mechanics: `count-pill` (and `count-pill-zero`) on the active-repair line; `position` class.

## Decisions

- White on `--accent` (#0d9488) is only 3.74:1, so the header gradient ends at `--accent-dark`
  (#0f766e, 5.47:1). Every point of the gradient is 5.17:1 or better against white.
- A translucent white fill on Log out drops white text to about 4.05:1, so the button is a
  translucent white outline on a transparent fill; hover darkens instead.
- `--danger` (#dc2626) is 4.83:1 on white but 4.41:1 on tinted backgrounds, so danger text only
  sits on white; hover fills with #b91c1c and white text.
- The mechanic card that is showing its repairs spans the row via `li:has(button[aria-expanded='true'])`.
- Vehicle dot colors come from a fixed CSS list keyed by `data-color`; unknown colors get a neutral
  dot. No user data goes into inline styles.

## Tests

`npm run lint`, `npm run format:check` clean; `npm run test:frontend` 146 passed;
`npm run build -w frontend` succeeds (the root has no `build` script).

Screenshots were taken with Playwright against the seeded in-memory E2E API
(`backend/scripts/e2e-server.js`) and the Vite dev server, instead of `npm run dev`, because no
local MongoDB was running and `backend/.env` could point at the Atlas database.

## Problems

- With the New repair form open, the flex-wrap toolbar let the form share the toolbar row; switched
  the tab layout to a grid.
- The header text was 24px further in than the page content; fixed the header padding.
- Delete wrapped to a second line in the narrow mechanic cards; made the card buttons slightly
  smaller.
