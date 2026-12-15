---
name: seed-db
description: Reset the local AutoTrack database to the demo data set and report the demo logins. Use when asked to seed, reset, or reload the database, to prepare a demo, or before running the Playwright E2E tests by hand. Also use when the seed data itself must change (new fields, counts, or demo accounts).
argument-hint: "[optional: what to change in the seed data]"
---

# /seed-db

Seed or change the AutoTrack demo data. Request: $ARGUMENTS

## Safety checks (always, before seeding)

1. Seeding **deletes every mechanic, customer, vehicle, repair and counter** in the target database.
2. Read `backend/.env.example` for the key names only. Never read `backend/.env` (denied in settings). Ask the user which database `MONGODB_URI` points at if it is unclear.
3. Never seed a database that is not local or a dedicated test database. If `NODE_ENV=production`, stop and ask; do not pass `--force` yourself.

## Reset the database (no arguments)

1. Run `npm run seed` from the repo root.
2. Report the inserted counts and the demo logins the script prints. The demo logins are defined once in `backend/src/seed/seedData.js` (`DEMO_LOGINS`); quote them from there, never invent them.
3. If the connection fails, report the error and remind the user that MongoDB must be running locally. Do not change config to work around it.

## Change the seed data (with arguments)

Follow the TDD rules in CLAUDE.md:

1. **Red:** add or change a test in `backend/tests/unit/seedData.test.js` (runs without a database) describing the new data. Run `npm test -w backend -- tests/unit/seedData.test.js` and confirm it fails on its assertion. Commit `test(seed): red - <change>`.
2. **Green:** change `backend/src/seed/seedData.js` only. Keep it deterministic and keep the rules the API enforces:
   - only Pending repairs may have no mechanic;
   - each repair's customer is its vehicle's owner;
   - state + license plate stays unique; states are valid codes;
   - every status and category stays covered; the demo customer keeps repairs in at least two statuses.
   Run the unit test, then `npm test -w backend -- tests/integration/seed.test.js`. Commit `feat(seed): green - <change>`.
3. If the PRD's data model (§7) changes, update it in a separate `docs(prd)` commit.
4. Reseed with `npm run seed` and report the new counts.

## Constraints

- Do not add dependencies.
- Do not print or commit real personal data; seeded people, emails (`@autotrack.dev`) and phones (`<area code>-555-01xx`) are fictional.
- Do not push.
