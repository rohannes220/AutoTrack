import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import VehiclesTab from './VehiclesTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listVehicles: vi.fn(),
    listCustomers: vi.fn(),
    createVehicle: vi.fn(),
    updateVehicle: vi.fn(),
  },
}));

const CUSTOMERS = [
  { id: 'c1', name: 'Jordan Lee', email: 'jordan@example.test', phone: '555-0100' },
  { id: 'c2', name: 'Sam Patel', email: 'sam@example.test', phone: '' },
];
const COROLLA = {
  id: 'v1',
  make: 'Toyota',
  model: 'Corolla',
  year: 2018,
  color: 'Blue',
  state: 'CA',
  licensePlate: '8ABC123',
  owner: 'c1',
};
const CIVIC = {
  id: 'v2',
  make: 'Honda',
  model: 'Civic',
  year: 2020,
  color: 'Red',
  state: 'NY',
  licensePlate: '7XYZ42',
  owner: 'c2',
};
const EDIT_COROLLA = 'Edit 2018 Toyota Corolla (CA 8ABC123)';

async function renderLoaded() {
  render(<VehiclesTab />);
  await screen.findByRole('table', { name: 'Vehicles' });
}

async function openEdit(name = EDIT_COROLLA) {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.findByRole('form', { name: 'Edit vehicle' });
}

function set(form, label, value) {
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });
}

const rowFor = (plate) => screen.getByRole('row', { name: new RegExp(plate) });

beforeEach(() => {
  api.listVehicles.mockResolvedValue([COROLLA, CIVIC]);
  api.listCustomers.mockResolvedValue(CUSTOMERS);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('editing a vehicle', () => {
  it('gives every row an Edit button in an Actions column', async () => {
    await renderLoaded();

    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    const edit = within(rowFor('8ABC123')).getByRole('button', { name: EDIT_COROLLA });
    expect(edit.closest('td')).toHaveClass('row-actions');
    expect(
      within(rowFor('7XYZ42')).getByRole('button', { name: 'Edit 2020 Honda Civic (NY 7XYZ42)' }),
    ).toBeInTheDocument();
  });

  it('opens an Edit vehicle form prefilled with the vehicle', async () => {
    await renderLoaded();

    const form = await openEdit();

    expect(within(form).getByLabelText('Make')).toHaveValue('Toyota');
    expect(within(form).getByLabelText('Model')).toHaveValue('Corolla');
    expect(within(form).getByLabelText('Year')).toHaveValue(2018);
    expect(within(form).getByLabelText('Color')).toHaveValue('Blue');
    expect(within(form).getByLabelText('State')).toHaveValue('CA');
    expect(within(form).getByLabelText('License plate')).toHaveValue('8ABC123');
    expect(within(form).getByLabelText('Owner')).toHaveValue('c1');
    expect(screen.queryByRole('form', { name: 'New vehicle' })).not.toBeInTheDocument();
  });

  it('keeps only one edit form open at a time', async () => {
    await renderLoaded();
    await openEdit();

    const form = await openEdit('Edit 2020 Honda Civic (NY 7XYZ42)');

    expect(screen.getAllByRole('form', { name: 'Edit vehicle' })).toHaveLength(1);
    expect(within(form).getByLabelText('Make')).toHaveValue('Honda');
  });

  it('sends only the changed fields, updates the row and closes the form', async () => {
    await renderLoaded();
    const form = await openEdit();
    api.updateVehicle.mockResolvedValue({ ...COROLLA, color: 'Green', year: 2019 });
    set(form, 'Color', 'Green');
    set(form, 'Year', '2019');

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() =>
      expect(api.updateVehicle).toHaveBeenCalledWith('v1', { year: 2019, color: 'Green' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Edit vehicle' })).not.toBeInTheDocument(),
    );
    const row = rowFor('8ABC123');
    expect(within(row).getByText('2019 Toyota Corolla')).toBeInTheDocument();
    expect(within(row).getByText('Green')).toBeInTheDocument();
    expect(row.querySelector('.color-dot')).toHaveAttribute('data-color', 'green');
    expect(api.createVehicle).not.toHaveBeenCalled();
  });

  it("shows the new owner's name after re-linking the vehicle", async () => {
    await renderLoaded();
    const form = await openEdit();
    api.updateVehicle.mockResolvedValue({ ...COROLLA, owner: 'c2' });
    set(form, 'Owner', 'c2');

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() => expect(api.updateVehicle).toHaveBeenCalledWith('v1', { owner: 'c2' }));
    await waitFor(() => expect(within(rowFor('8ABC123')).getByText('Sam Patel')).toBeVisible());
    expect(within(rowFor('8ABC123')).queryByText('Jordan Lee')).not.toBeInTheDocument();
  });

  it('closes without a request when nothing changed', async () => {
    await renderLoaded();
    const form = await openEdit();

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Edit vehicle' })).not.toBeInTheDocument(),
    );
    expect(api.updateVehicle).not.toHaveBeenCalled();
  });

  it('Cancel closes the form and changes nothing', async () => {
    await renderLoaded();
    const form = await openEdit();
    set(form, 'Color', 'Purple');
    set(form, 'Owner', 'c2');

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'Edit vehicle' })).not.toBeInTheDocument();
    expect(api.updateVehicle).not.toHaveBeenCalled();
    const row = rowFor('8ABC123');
    expect(within(row).getByText('Blue')).toBeInTheDocument();
    expect(within(row).getByText('Jordan Lee')).toBeInTheDocument();
  });

  it.each([
    [
      'a duplicate state + plate',
      'A vehicle with this license plate is already registered in this state',
    ],
    ['a year out of range', 'year must be between 2000 and 2026'],
  ])("shows the server's message for %s and keeps the form open", async (_label, message) => {
    await renderLoaded();
    const form = await openEdit();
    api.updateVehicle.mockRejectedValue(new Error(message));
    set(form, 'License plate', '7XYZ42');

    fireEvent.submit(form);

    expect(await within(form).findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('form', { name: 'Edit vehicle' })).toBeInTheDocument();
    expect(within(rowFor('8ABC123')).getByText('Jordan Lee')).toBeInTheDocument();
  });
});
