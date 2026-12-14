import { expect, test } from '@playwright/test';

// Demo login from backend/src/seed/seedData.js (DEMO_LOGINS); the E2E server seeds it.
const MECHANIC = { email: 'alex.rivera@autotrack.dev', password: 'mechanic-demo-1' };

// A seeded Pending repair (Riley Chen's Tesla) that no other spec depends on.
const WORK_ORDER = 'WO-0006';
const DESCRIPTION = 'Replace 12V battery, update firmware and check cabin sensors';

test('mechanic edits a repair description and estimated cost and sees the change', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Mechanic' }).check();
  await page.getByLabel('Email').fill(MECHANIC.email);
  await page.getByLabel('Password').fill(MECHANIC.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('table', { name: 'Repairs' })).toBeVisible();

  const row = page.getByRole('row', { name: new RegExp(WORK_ORDER) });
  await row.getByRole('button', { name: `Edit work order ${WORK_ORDER}` }).click();
  const form = page.getByRole('form', { name: `Edit work order ${WORK_ORDER}` });
  await expect(form.getByLabel('Description')).not.toHaveValue('');
  await form.getByLabel('Description').fill(DESCRIPTION);
  await form.getByLabel('Estimated cost ($)').fill('425.75');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toBeHidden();

  // The table shows no description or cost, so reopen the form after a reload to check that
  // the server saved both.
  await page.reload();
  await page
    .getByRole('row', { name: new RegExp(WORK_ORDER) })
    .getByRole('button', { name: `Edit work order ${WORK_ORDER}` })
    .click();
  await expect(form.getByLabel('Description')).toHaveValue(DESCRIPTION);
  await expect(form.getByLabel('Estimated cost ($)')).toHaveValue('425.75');
});
