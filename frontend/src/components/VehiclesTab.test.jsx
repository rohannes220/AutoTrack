import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import VehiclesTab from './VehiclesTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listVehicles: vi.fn(),
    listCustomers: vi.fn(),
    createVehicle: vi.fn(),
  },
}));

const CUSTOMERS = [
  { id: 'c1', name: 'Jordan Lee', email: 'jordan@example.test', phone: '555-0100' },
  { id: 'c2', name: 'Sam Patel', email: 'sam@example.test', phone: '' },
];
const VEHICLES = [
  {
    id: 'v1',
    make: 'Toyota',
    model: 'Corolla',
    year: 2018,
    color: 'Blue',
    state: 'MA',
    licensePlate: 'ABC123',
    owner: 'c1',
  },
];
const NEW_VEHICLE = {
  id: 'v2',
  make: 'Honda',
  model: 'Civic',
  year: 2020,
  color: 'Red',
  state: 'NY',
  licensePlate: '7XYZ42',
  owner: 'c2',
};

async function renderLoaded() {
  render(<VehiclesTab />);
  await screen.findByRole('table', { name: 'Vehicles' });
}

async function openForm() {
  fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
  return screen.findByRole('form', { name: 'New vehicle' });
}

function fillForm(form) {
  const set = (label, value) =>
    fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  set('Make', 'Honda');
  set('Model', 'Civic');
  set('Year', '2020');
  set('Color', 'Red');
  set('State', 'NY');
  set('License plate', '7xyz42');
  set('Owner', 'c2');
}

beforeEach(() => {
  api.listVehicles.mockResolvedValue(VEHICLES);
  api.listCustomers.mockResolvedValue(CUSTOMERS);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('VehiclesTab', () => {
  it('shows a loading message, then a table with the owner name', async () => {
    render(<VehiclesTab />);

    expect(screen.getByText('Loading vehicles…')).toBeInTheDocument();
    const row = await screen.findByRole('row', { name: /ABC123/ });
    for (const text of ['2018 Toyota Corolla', 'Blue', 'MA', 'ABC123', 'Jordan Lee']) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
  });

  it('says so when there are no vehicles', async () => {
    api.listVehicles.mockResolvedValue([]);

    render(<VehiclesTab />);

    expect(await screen.findByText('No vehicles yet.')).toBeInTheDocument();
  });

  it('shows an alert when loading fails', async () => {
    api.listVehicles.mockRejectedValue(new Error('Forbidden'));

    render(<VehiclesTab />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
  });

  it('opens a New vehicle form with a labeled input for every field', async () => {
    await renderLoaded();
    expect(screen.getByRole('button', { name: 'Add vehicle' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    const form = await openForm();

    expect(screen.getByRole('button', { name: 'Add vehicle' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    for (const label of ['Make', 'Model', 'Year', 'Color', 'State', 'License plate', 'Owner']) {
      expect(within(form).getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('offers every US state code and each customer as owner', async () => {
    await renderLoaded();
    const form = await openForm();

    const states = within(within(form).getByLabelText('State')).getAllByRole('option');
    expect(states).toHaveLength(51 + 1);
    expect(states[0]).toHaveTextContent('Choose a state');
    const owners = within(within(form).getByLabelText('Owner'))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(owners).toEqual(['Choose an owner', 'Jordan Lee', 'Sam Patel']);
  });

  it('creates the vehicle, adds it to the table, and closes the form', async () => {
    await renderLoaded();
    const form = await openForm();
    api.createVehicle.mockResolvedValue(NEW_VEHICLE);
    fillForm(form);

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() =>
      expect(api.createVehicle).toHaveBeenCalledWith({
        make: 'Honda',
        model: 'Civic',
        year: 2020,
        color: 'Red',
        state: 'NY',
        licensePlate: '7xyz42',
        owner: 'c2',
      }),
    );
    const row = await screen.findByRole('row', { name: /7XYZ42/ });
    expect(within(row).getByText('Sam Patel')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'New vehicle' })).not.toBeInTheDocument();
  });

  it("shows the server's message and keeps the form open when saving fails", async () => {
    await renderLoaded();
    const form = await openForm();
    api.createVehicle.mockRejectedValue(
      new Error('A vehicle with this license plate is already registered in this state'),
    );
    fillForm(form);

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('already registered');
    expect(screen.getByRole('form', { name: 'New vehicle' })).toBeInTheDocument();
  });

  it('closes the form on Cancel', async () => {
    await renderLoaded();
    const form = await openForm();

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'New vehicle' })).not.toBeInTheDocument();
  });
});
