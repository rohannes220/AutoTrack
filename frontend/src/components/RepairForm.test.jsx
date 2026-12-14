import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import RepairForm from './RepairForm.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listVehicles: vi.fn(),
    listMechanics: vi.fn(),
    createRepair: vi.fn(),
  },
}));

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
  {
    id: 'v2',
    make: 'Ford',
    model: 'F-150',
    year: 2015,
    color: 'White',
    state: 'NY',
    licensePlate: 'TRK501',
    owner: 'c2',
  },
];
const MECHANICS = [
  { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician', activeRepairs: 2 },
  { id: 'm2', name: 'Casey Brooks', position: 'Apprentice', activeRepairs: 0 },
];

let onCreated;
let onCancel;

async function renderForm() {
  render(<RepairForm onCreated={onCreated} onCancel={onCancel} />);
  await screen.findByRole('option', { name: '2015 Ford F-150 (NY TRK501)' });
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText('Vehicle'), { target: { value: 'v2' } });
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Engine' } });
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Misfire' } });
  fireEvent.change(screen.getByLabelText('Estimated cost ($)'), { target: { value: '450.50' } });
  fireEvent.change(screen.getByLabelText('Date received'), { target: { value: '2026-12-01' } });
  fireEvent.change(screen.getByLabelText('Expected completion'), {
    target: { value: '2026-12-05' },
  });
}

beforeEach(() => {
  onCreated = vi.fn();
  onCancel = vi.fn();
  api.listVehicles.mockResolvedValue(VEHICLES);
  api.listMechanics.mockResolvedValue(MECHANICS);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('RepairForm', () => {
  it('is a form named "New repair" with a labeled input for every field', async () => {
    await renderForm();

    expect(screen.getByRole('form', { name: 'New repair' })).toBeInTheDocument();
    for (const label of [
      'Vehicle',
      'Category',
      'Description',
      'Estimated cost ($)',
      'Date received',
      'Expected completion',
      'Mechanic (optional)',
      'Notes (optional)',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('offers the vehicles, the four categories, and Unassigned plus each mechanic', async () => {
    await renderForm();

    const optionsOf = (label) =>
      within(screen.getByLabelText(label))
        .getAllByRole('option')
        .map((option) => option.textContent);
    expect(optionsOf('Vehicle')).toEqual([
      'Choose a vehicle',
      '2018 Toyota Corolla (MA ABC123)',
      '2015 Ford F-150 (NY TRK501)',
    ]);
    expect(optionsOf('Category')).toEqual(['Oil', 'Electronics', 'Engine', 'Body']);
    expect(optionsOf('Mechanic (optional)')).toEqual([
      'Unassigned',
      'Alex Rivera (Lead Technician)',
      'Casey Brooks (Apprentice)',
    ]);
  });

  it('creates an unassigned repair without sending mechanic or empty notes', async () => {
    await renderForm();
    const created = { id: 'r9', repairNumber: 'WO-0009' };
    api.createRepair.mockResolvedValue(created);
    fillRequired();

    fireEvent.click(screen.getByRole('button', { name: 'Create repair' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    expect(api.createRepair).toHaveBeenCalledWith({
      vehicle: 'v2',
      category: 'Engine',
      description: 'Misfire',
      estimatedCost: 450.5,
      dateReceived: '2026-12-01',
      expectedCompletionDate: '2026-12-05',
    });
  });

  it('sends the chosen mechanic and trimmed notes', async () => {
    await renderForm();
    api.createRepair.mockResolvedValue({ id: 'r9' });
    fillRequired();
    fireEvent.change(screen.getByLabelText('Mechanic (optional)'), { target: { value: 'm2' } });
    fireEvent.change(screen.getByLabelText('Notes (optional)'), {
      target: { value: '  Customer waiting  ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create repair' }));

    await waitFor(() => expect(api.createRepair).toHaveBeenCalled());
    expect(api.createRepair.mock.calls[0][0]).toMatchObject({
      mechanic: 'm2',
      notes: 'Customer waiting',
    });
  });

  it("shows the server's message and stays open when creating fails", async () => {
    await renderForm();
    api.createRepair.mockRejectedValue(
      new Error('expectedCompletionDate cannot be before dateReceived'),
    );
    fillRequired();

    fireEvent.click(screen.getByRole('button', { name: 'Create repair' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be before dateReceived');
    expect(onCreated).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Create repair' })).toBeEnabled();
  });

  it('calls onCancel when Cancel is clicked', async () => {
    await renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('shows an alert when the vehicles or mechanics cannot be loaded', async () => {
    api.listVehicles.mockRejectedValue(new Error('Forbidden'));

    render(<RepairForm onCreated={onCreated} onCancel={onCancel} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
  });
});
