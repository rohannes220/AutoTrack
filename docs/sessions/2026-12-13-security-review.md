# 2026-12-13: Security review of feature/us07-manage-mechanics

Reviewer: the `security-reviewer` instructions in `.claude/agents/security-reviewer.md` (model sonnet). The agent file was created in this session, which can't load new agent types, so the instructions ran on a general-purpose sonnet agent told to follow that file read-only. Base: `origin/integration` (81a4c1d), `git diff origin/integration...HEAD`.

## Reviewer output (verbatim)

Security review: CHANGES REQUESTED

| Severity | OWASP | File:line | Problem | Fix |
| --- | --- | --- | --- | --- |
| Critical (dependency; not introduced by this branch) | A06 | package-lock.json (`node_modules/mongoose/node_modules/mongodb`, via `mongoose`) | `npm audit --omit=dev` reports 2 critical advisories in the `mongodb` driver (3.3.3 - 7.9.0-dev), pulled in by `mongoose`. GHSA-qmhq-mh7j-xr7c: SRV validation can redirect database traffic outside the expected domain. GHSA-77w5-j825-v4qm: a timeout can expose other users' database replies. GHSA-c5cf-gf4q-92vj: OIDC ENVIRONMENT confusion bypasses ALLOWED_HOSTS and leaks bearer tokens. | Upgrade `mongoose`. npm's suggested fix is mongoose 9.13.4, a breaking change, so run the full test suite after upgrading. Or record an accepted-risk decision if the project deploys only against a trusted local MongoDB. |
| Low | A07 | backend/src/services/mechanicService.js:182, 213 | The temporary password has a minimum length of 8 but no maximum. bcrypt only uses the first 72 bytes, so a very long password is silently truncated. A multi-megabyte string in the JSON body also makes the server hash a large input. | Add a maximum such as 72 bytes (`Buffer.byteLength`) to the `temporaryPassword` check. |
| Low | A04 | backend/src/middleware/auth.js:38-45 | `requireAccount` checks only that the account exists. Deleting a mechanic stops that mechanic's token, but a mechanic who changes their own email or is edited keeps any older token valid until it expires (default 8h, backend/src/config/env.js:10). There is no way to revoke the sessions of an account that still exists. The PRD has no such requirement, so this is hardening only. | Optional: if revocation is wanted, add a `tokenVersion` claim. Otherwise accept the risk. |

Checked

1. Access control (A01): Pass. Every route in backend/src/routes/mechanicRoutes.js:8 (POST, GET, PATCH, DELETE) sits behind `requireAuth, requireAccount, requireRole('mechanic')`. The same chain was added to the customer, vehicle, repair and `/api/me` routers. `requireAccount` (auth.js:38-45) looks up the account in the collection for the token's role and rejects malformed ids with 401. A customer token cannot pass as a mechanic, and a deleted account's token is refused. `/api/me` (backend/src/controllers/meController.js:5-23) uses only `req.user.id`. `getCustomerRepair` (repairService.js:162-171) filters on `{_id, customer}` and returns 404 for another customer's repair. Customers never see `notes` or the customer block (repairService.js:143-148). No IDOR found. Self-delete is blocked by comparing the stored id (mechanicService.js:303), and mechanics assigned to repairs are protected from deletion (mechanicService.js:306).
2. Injection (A03): Pass. `validateMechanicFields` (mechanicService.js:226-243) requires a plain object, rejects every key outside the allowlist (including `$`-prefixed keys, `role` and `passwordHash`), and `CHECKS` requires strings, so `{ $ne: ... }` values are rejected. Ids go through `isObjectIdString` (mechanicService.js:281, validate.js:22) before any query. `Mechanic.create` is called with explicit fields only. The mechanic routes have no search input.
3. Authentication (A07): Pass. Passwords are hashed with bcrypt at cost 12 (4 only when NODE_ENV is test; mechanicService.js:181, 273). `passwordHash` has `select: false` (backend/src/models/Mechanic.js:8), and `toMechanicResponse` (mechanicService.js:245-252) returns only id, name, position and email. mechanicsManage.test.js:271-285 asserts the hash and password never appear. The JWT secret comes from the environment and startup fails without it outside test (env.js:14). Tokens expire (default 8h) and only HS256 is accepted (jwt.js:15). Login hides whether an email exists and equalizes timing (authService.js:8-19). Role is immutable and cannot be set through the API.
4. Sensitive data exposure (A02/A04): Pass. The new `/api/mechanics` responses carry no hash or role. No secrets in the diff. The only `VITE_` variable is `VITE_MECHANIC_TOKEN` (frontend/src/services/apiClient.js:18). It is pre-existing and is an optional dev override of the session token, not a secret committed to the repo. The new React components render values as text, and I found no `innerHTML` or `dangerouslySetInnerHTML` in them. The new frontend `apiClient` methods URL-encode ids.
5. Misconfiguration (A05): Pass. All new handlers throw `AppError` into the central handler (backend/src/middleware/errorHandler.js:9-24). 5xx responses are the generic "Internal server error", and `x-powered-by` is disabled (app.js:14). A duplicate email maps to 409 without leaking Mongo internals (mechanicService.js:254-263).
6. Vulnerable components (A06): `npm audit --omit=dev` ran. It found 2 critical vulnerabilities in `mongodb` via `mongoose` (see the table). No high-severity advisories were reported.
7. Input validation: Pass. POST and PATCH validate type, required fields, email format and password length, and reject unknown keys. PATCH requires at least one field and cannot change the password or role. DELETE takes only the id from the path, validated by `findMechanicOr404`. Not checked: whether the frontend forms trim input before sending (the server trims anyway).
8. Tests: Mostly pass. backend/tests/integration/mechanicsManage.test.js covers 403 for a customer and 401 with no token on POST, PATCH and DELETE (lines 245-269), and 404 for unknown and malformed ids on PATCH (lines 160-168). Self-delete (400) and the duplicate email (409) are covered. backend/tests/integration/deletedAccountToken.test.js covers the deleted-account 401, and its `it` blocks were not read in full. I did not confirm a 404 test for DELETE with unknown or malformed ids, or a 401 test for a token signed for a mechanic id that is actually a customer id. I did not check whether the other routers that gained `requireAccount` (customers, vehicles, repairs, `/api/me`) have deleted-token tests.

Notes

- Pre-existing and unchanged by this branch: there is no rate limiting or lockout on the login endpoints (backend/src/routes/authRoutes.js:6-7). I did not rate it, since it is outside this diff.
- `requireAccount` adds one database lookup to every authenticated request. This is acceptable for a single-shop app.
- There is a small race between the `Repair.exists` check and `deleteOne` (mechanicService.js:306-309). A repair assigned in between would reference a deleted mechanic. I rated this Info and did not make it a finding, because `assertMechanicExists` runs on repair updates (repairService.js:122-124) and the window is tiny.

## Verification by the main session

Each claim was checked against the working tree at HEAD:

- **Findings confirmed:** `npm audit --omit=dev` reports 2 critical (`mongodb` via `mongoose`; fix is the breaking upgrade to mongoose 9.13.4). The issue predates this branch. The missing maximum on `temporaryPassword` is real.
- **Line numbers off:** `mechanicService.js` has 152 lines; the cited numbers 181-309 look like diff offsets. The real lines are: password check :55, `BCRYPT_ROUNDS` :11, `validateMechanicFields` :68, `toMechanicResponse` :87, `withDuplicateEmailCheck` :96, `findMechanicOr404` :122, self-delete check :145, `Repair.exists` :148. The router chain is at `mechanicRoutes.js:7`.
- **Test gaps the reviewer could not confirm already exist:** DELETE 404 for unknown and malformed ids (`mechanicsManage.test.js:215-224`). A customer id claiming the mechanic role, plus deleted-token tests on the customers, vehicles, repairs and `/api/me` routers (`deletedAccountToken.test.js`).

## Re-review with the security-reviewer agent

Run after commit `812206d` (72-byte `temporaryPassword` maximum), using the `security-reviewer` agent itself (model sonnet). Base: `origin/integration`.

### Reviewer output (verbatim)

Security review: PASS WITH NOTES

| Severity | OWASP | File:line | Problem | Fix |
| --- | --- | --- | --- | --- |
| Low (npm audit rates it critical; not introduced by this branch) | A06 | node_modules/mongoose/node_modules/mongodb (via `mongoose`) | `npm audit --omit=dev` reports 2 critical advisories in the `mongodb` driver pulled in by `mongoose` (5.7.6 - 9.11.4). They are GHSA-qmhq-mh7j-xr7c (SRV validation can redirect DB traffic), GHSA-77w5-j825-v4qm (timeout can expose other users' DB replies) and GHSA-c5cf-gf4q-92vj (OIDC ALLOWED_HOSTS bypass). The branch adds no dependencies. I rated it Low for this change because the driver is already in use, I found no exploit path in the diff, and the fix is a breaking upgrade. | Plan an upgrade to `mongoose@9.13.4` (breaking change) in a separate change. Keep `MONGODB_URI` trusted and env-only. |

Checked

1. Broken access control: `backend/src/routes/mechanicRoutes.js:8` (`requireAuth, requireAccount, requireRole('mechanic')`) guards the new POST, PATCH and DELETE routes. The same chain is on the customer, vehicle and repair routes, and `meRoutes.js` uses `requireAccount` with `requireRole('customer')`. `requireAccount` (`backend/src/middleware/auth.js:38`) checks the token's role against the matching collection, so a deleted account or a role-mismatched id gets 401. The `/api/me/*` handlers were not changed. Self-delete is blocked by comparing the stored id (`mechanicService.js:~137`), and uppercase ids are covered by a test. Result: OK.
2. Injection: ids go through `isObjectIdString` before any query (`mechanicService.js` `findMechanicOr404`; `auth.js:41`). Bodies are checked against an allowlist, so `$` keys are rejected as unknown fields. No raw body or query object reaches Mongo. `Mechanic.create` and `set` receive only validated fields. Result: OK.
3. Authentication: bcrypt hashing is used in `mechanicService.js` `createMechanic` and in `customerService.js:80,149`. `passwordHash` has `select: false` (`Mechanic.js:8`, `Customer.js:10`). `toMechanicResponse` returns only id, name, position and email. The test at `mechanicsManage.test.js:271` asserts no hash in create or edit responses. Tokens expire (`jwt.js:8` `expiresIn`), and the secret is read in `config/env.js:13` and fails fast if missing. The new `checkTemporaryPassword` (`validate.js:24-35`) requires 8 characters or more and at most 72 UTF-8 bytes, measured with `Buffer.byteLength`. bcrypt would otherwise silently truncate longer passwords. It is used for both mechanic create and customer create and reset. `temporaryPasswordLength.test.js` covers the exact 72-byte boundary on create (lines 44 and 65). Mechanic PATCH cannot change the password or role. Result: OK.
4. Sensitive data: responses are mapped to public fields only, and there are no secrets in the diff. The only `VITE_` variable is the existing `VITE_MECHANIC_TOKEN` fallback (`frontend/src/services/apiClient.js:18`). The branch did not add it, and the code comment says it is for local use. Result: OK, see Notes.
5. Misconfiguration: errors go through `errorHandler` (`middleware/errorHandler.js:22`), and 5xx responses return the generic "Internal server error". The duplicate-key (11000) error is mapped to a 409. Result: OK.
6. Components: `npm audit --omit=dev` ran and found 2 critical advisories, both on `mongodb` through `mongoose`. See the table. There are no other high or critical advisories.
7. Input validation: POST and PATCH on mechanics validate type, required fields and unknown keys through `validateMechanicFields`. PATCH needs at least one field. DELETE takes only a validated id. Customer create and PATCH use the same allowlist approach, now with the shared password check. Result: OK.
8. Tests: `mechanicsManage.test.js` covers 401 without a token (line 264) and 403 for a customer (line 252) on POST, PATCH and DELETE. It covers 404 for unknown and malformed ids on PATCH (line 164) and DELETE (line 218). It also covers 409 on duplicate email and on a mechanic assigned to repairs, and the self-delete 400. `deletedAccountToken.test.js` covers tokens for deleted accounts. Result: OK.

Notes

- The `VITE_MECHANIC_TOKEN` fallback in `apiClient.js:18` is an existing design. Anything set in a `VITE_` variable ships to the browser, so it must never be set in a production build.
- Login rate limiting is not part of this checklist and I did not review it. It would still be a sensible hardening step, since mechanics can now create other mechanic accounts.
- PRD §12 still lists the admin-role question as open. Any mechanic can create or delete any other mechanic here. Please confirm that this matches the intended scope.

### Verification by the main session

- **Confirmed:** `checkTemporaryPassword` is at `validate.js:24-35`; `requireAccount` is at `auth.js:38` with the id check at `:41`; customer hashing is at `customerService.js:80,149`; `Customer.js:10`, `jwt.js:8`, `apiClient.js:18`; the test lines 44, 65, 164, 218, 252, 264 and 271.
- **Line numbers off by one or two:** the router chain is at `mechanicRoutes.js:7`; the self-delete check is at `mechanicService.js:135`; the secret is read at `env.js:9` and fails fast at `:14-15`; the error response is at `errorHandler.js:23`.
- **Incorrect note:** PRD §12 no longer lists the admin-role question. Commit `ce0497a` resolved it ("No admin role. Any logged-in mechanic can manage mechanic accounts."), and `ed16266` updated CLAUDE.md to match.
- **Severity differs from the first review:** this run rated the `mongodb` advisories Low "for this change" (pre-existing; no new dependency), while npm and the first review rate them Critical. The agent's own rules say any Medium or higher means CHANGES REQUESTED, so by those rules the verdict would still be CHANGES REQUESTED until the `mongoose` upgrade lands or the risk is formally accepted. No finding was raised against code this branch changed.
