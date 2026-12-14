# US-07 addition: manage mechanic accounts: plan

## Context

Any logged-in mechanic can add, edit, and delete mechanic accounts. This resolves the PRD §12 open question: there is no admin role. Branch `feature/us07-manage-mechanics`; no GitHub issue, so commits end with `(US-07)`. Pattern: the customer create/edit/delete code (`customerService.js`, `CustomersTab.jsx`).

## Access rule

Mechanic only. Customers get 403 and anonymous users get 401 on `POST /api/mechanics`, `PATCH /api/mechanics/:mechanicId`, and `DELETE /api/mechanics/:mechanicId`. `passwordHash` never appears in a response.

## Steps (red, then green, per criterion)

0. `docs(prd)`: resolve §12, add US-07 criteria, add three §8 rows.
1. **B1 create** (`backend/tests/integration/mechanicsManage.test.js`): 201 with `{ id, name, position, email }`; bcrypt-hashed temporary password that can log in; duplicate email 409; invalid or unknown fields 400.
2. **B2 edit**: name, position, email only (allowlist; `role`, `passwordHash`, `temporaryPassword`, `$` keys rejected with 400); duplicate email 409; unknown or malformed id 404.
3. **B3 delete**: 204 when the mechanic is assigned to no repair; 409 "reassign their repairs first" when assigned to a repair in any status; 404 for unknown ids.
4. **B4 self-delete**: 400, and the account stays.
5. **B5 access and leaks**: guard tests (the router-level `requireRole('mechanic')` already existed), verified by temporary break.
6. **F1 add** (`frontend/src/components/MechanicsTab.manage.test.jsx`): "Add mechanic" form; the new card shows 0 active repairs.
7. **F2 edit**: an Edit button per card; only changed fields are sent.
8. **F3 delete**: Delete opens a confirmation ("Delete mechanic Alex Rivera? This can't be undone.") with Confirm and Cancel; only Confirm deletes; the server's refusal message is shown on the card.

## Assumptions

- `GET /api/mechanics` deliberately never returns email (existing test), so the edit form's email field starts empty ("New email (optional)") and is sent only when typed.
- PATCH cannot reset a mechanic's password (not requested).
- A mechanic may edit their own record; only deleting it is blocked.
- No seed or E2E changes.

## Out of scope / follow-ups

- A deleted mechanic's JWT stays valid until it expires (`requireAuth` does not check that the account still exists).
- Shared account-field validation between `customerService` and `mechanicService`.
