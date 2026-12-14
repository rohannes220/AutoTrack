import { expect, test } from '@playwright/test';

// Demo login from backend/src/seed/seedData.js (DEMO_LOGINS); the E2E server seeds it.
const MECHANIC = { email: 'alex.rivera@autotrack.dev', password: 'mechanic-demo-1' };

// A seeded vehicle and a seeded customer that no other spec depends on.
const VEHICLE = '2017 Ram 1500 (TX RAM1500)';
const NEW_OWNER = 'Sage Allen';

test('mechanic edits a vehicle color and owner and sees the change', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Mechanic' }).check();
  await page.getByLabel('Email').fill(MECHANIC.email);
  await page.getByLabel('Password').fill(MECHANIC.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Mechanic dashboard' })).toBeVisible();

  await page.getByRole('tab', { name: 'Vehicles' }).click();
  const row = page.getByRole('row', { name: /RAM1500/ });
  await expect(row).toContainText('White');
  await expect(row).not.toContainText(NEW_OWNER);

  await row.getByRole('button', { name: `Edit ${VEHICLE}` }).click();
  const form = page.getByRole('form', { name: 'Edit vehicle' });
  await expect(form.getByLabel('License plate')).toHaveValue('RAM1500');
  await form.getByLabel('Color').selectOption('Red');
  await form.getByLabel('Owner').selectOption({ label: NEW_OWNER });
  await form.getByRole('button', { name: 'Save vehicle' }).click();

  await expect(form).toBeHidden();
  await expect(row).toContainText('Red');
  await expect(row).toContainText(NEW_OWNER);

  // The change was saved on the server, not just in the page.
  await page.reload();
  await page.getByRole('tab', { name: 'Vehicles' }).click();
  await expect(page.getByRole('row', { name: /RAM1500/ })).toContainText('Red');
  await expect(page.getByRole('row', { name: /RAM1500/ })).toContainText(NEW_OWNER);
});
