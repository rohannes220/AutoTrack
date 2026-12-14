import { expect, test } from '@playwright/test';

// Demo logins come from backend/src/seed/seedData.js (DEMO_LOGINS); the E2E server seeds them.
const MECHANIC = { email: 'alex.rivera@autotrack.dev', password: 'mechanic-demo-1' };
const CUSTOMER = { email: 'jordan.lee@autotrack.dev', password: 'customer-demo-1' };

// A plate that is not in the seed data, so this run's vehicle is easy to find.
const PLATE = `E2E${Date.now().toString().slice(-4)}`;
const VEHICLE_LABEL = `2020 Honda Accord (CA ${PLATE})`;

async function logIn(page, role, { email, password }) {
  await page.goto('/');
  await page.getByRole('radio', { name: role }).check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

test.describe.serial('repair status flows from mechanic to customer', () => {
  let repairNumber;

  test('mechanic logs in, registers a vehicle, creates a work order and updates its status', async ({
    page,
  }) => {
    await logIn(page, 'Mechanic', MECHANIC);
    await expect(page.getByRole('heading', { name: 'Mechanic dashboard' })).toBeVisible();

    // Register a vehicle for the demo customer.
    await page.getByRole('tab', { name: 'Vehicles' }).click();
    await page.getByRole('button', { name: 'Add vehicle' }).click();
    const vehicleForm = page.getByRole('form', { name: 'New vehicle' });
    await vehicleForm.getByLabel('Make').fill('Honda');
    await vehicleForm.getByLabel('Model').fill('Accord');
    await vehicleForm.getByLabel('Year').fill('2020');
    await vehicleForm.getByLabel('Color').selectOption('Gray');
    await vehicleForm.getByLabel('State').selectOption('CA');
    await vehicleForm.getByLabel('License plate').fill(PLATE);
    await vehicleForm.getByLabel('Owner').selectOption({ label: 'Jordan Lee' });
    await vehicleForm.getByRole('button', { name: 'Save vehicle' }).click();
    await expect(page.getByRole('row', { name: new RegExp(PLATE) })).toBeVisible();

    // Create a work order for it, unassigned.
    await page.getByRole('tab', { name: 'Repairs' }).click();
    await page.getByRole('button', { name: '+ New repair' }).click();
    const repairForm = page.getByRole('form', { name: 'New repair' });
    await repairForm.getByLabel('Vehicle').selectOption({ label: VEHICLE_LABEL });
    await repairForm.getByLabel('Category').selectOption('Body');
    await repairForm.getByLabel('Description').fill('Fix door ding from E2E test');
    await repairForm.getByLabel('Estimated cost ($)').fill('275');
    await repairForm.getByLabel('Date received').fill('2026-12-13');
    await repairForm.getByLabel('Expected completion').fill('2026-12-16');
    await repairForm.getByRole('button', { name: 'Create repair' }).click();

    const row = page.getByRole('row', { name: new RegExp(PLATE) });
    await expect(row).toContainText('Unassigned');
    repairNumber = (await row.getByRole('cell').first().textContent()).trim();
    expect(repairNumber).toMatch(/^WO-\d{4}$/);

    // Assign it and move it to In Progress.
    await row.getByRole('button', { name: `Assign ${repairNumber} to me` }).click();
    await expect(row).toContainText('Alex Rivera');
    await row.getByLabel(`Status for ${repairNumber}`).selectOption('In Progress');
    await expect(row.getByLabel(`Status for ${repairNumber}`)).toHaveValue('In Progress');
  });

  test('customer logs in and sees the status change', async ({ page }) => {
    await logIn(page, 'Customer', CUSTOMER);
    await expect(page.getByRole('heading', { name: 'My vehicles' })).toBeVisible();

    const vehicle = page.getByRole('region', { name: VEHICLE_LABEL });
    const repairRow = vehicle.getByRole('row', { name: new RegExp(repairNumber) });
    await expect(repairRow).toContainText('In Progress');
    await expect(repairRow).toContainText('$275.00');
    await expect(repairRow).toContainText('2026-12-16');

    await repairRow.getByRole('button', { name: `View details for ${repairNumber}` }).click();
    await expect(page.getByRole('heading', { name: `Repair ${repairNumber}` })).toBeVisible();
    // Playwright follows ARIA and gives <dd> no accessible name, so find each value by its label.
    await expect(page.getByLabel('Status', { exact: true })).toHaveText('In Progress');
    await expect(page.getByLabel('Mechanic', { exact: true })).toHaveText('Alex Rivera');

    // Read-only: no editing controls anywhere in the customer view.
    await expect(page.getByRole('combobox')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);
  });

  test("customer cannot open another customer's repair", async ({ page }) => {
    await logIn(page, 'Customer', CUSTOMER);
    await expect(page.getByRole('heading', { name: 'My vehicles' })).toBeVisible();
    const token = await page.evaluate(
      () => JSON.parse(sessionStorage.getItem('autotrack.session')).token,
    );

    // WO-0004 belongs to another seeded customer (Sam Patel's Honda Civic).
    const others = await page.request.get('/api/repairs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(others.status()).toBe(403);
    const mine = await page.request.get('/api/me/repairs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const numbers = (await mine.json()).repairs.map((repair) => repair.repairNumber);
    expect(numbers).not.toContain('WO-0004');
  });
});
