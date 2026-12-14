import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import RepairsTab from './RepairsTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  getCurrentMechanicId: () => 'm1',
  api: {
    listRepairs: vi.fn(),
    updateRepair: vi.fn(),
    createRepair: vi.fn(),
    deleteRepair: vi.fn(),
    listVehicles: vi.fn(),
    listMechanics: vi.fn(),
  },
}));

const ALEX = { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician' };
const CASEY = { id: 'm2', name: 'Casey Brooks', position: 'Apprentice' };

function repair(number, overrides = {}) {
  return {
    id: `r${number}`,
    repairNumber: `WO-000${number}`,
    category: 'Oil',
    description: 'Oil change',
    estimatedCost: 89.99,
    status: 'Pending',
    dateReceived: '2026-12-01T00:00:00.000Z',
    expectedCompletionDate: '2026-12-03T00:00:00.000Z',
    notes: '',
    vehicle: {
      id: 'v1',
      make: 'Toyota',
      model: 'Corolla',
      year: 2018,
      state: 'MA',
      licensePlate: 'ABC123',
    },
    customer: { id: 'c1', name: 'Jordan Lee' },
    mechanic: null,
    ...overrides,
  };
}

const REPAIRS = [
  repair(1),
  repair(2, { mechanic: CASEY, category: 'Engine', description: 'Replace timing belt' }),
  repair(3, { mechanic: ALEX, status: 'In Progress' }),
  repair(4, { mechanic: ALEX, status: 'Completed' }),
];

const countIn = (name) =>
  within(screen.getByRole('group', { name })).getByTestId('count').textContent;
const rowFor = (number) => screen.getByRole('row', { name: new RegExp(number) });
const editForm = (number) => screen.findByRole('form', { name: `Edit work order ${number}` });

async function renderLoaded() {
  api.listRepairs.mockResolvedValue(REPAIRS);
  api.listMechanics.mockResolvedValue([ALEX, CASEY]);
  render(<RepairsTab />);
  await screen.findByRole('table', { name: 'Repairs' });
}

async function openEdit(number) {
  fireEvent.click(screen.getByRole('button', { name: `Edit work order ${number}` }));
  const form = await editForm(number);
  // The mechanic list loads after the form opens.
  await within(form).findByRole('option', { name: /Casey Brooks/ });
  return form;
}

function set(form, label, value) {
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('RepairsTab: editing a work order', () => {
  it('gives every non-Completed repair an Edit button in its actions cell', async () => {
    await renderLoaded();

    for (const number of ['WO-0001', 'WO-0002', 'WO-0003']) {
      const edit = within(rowFor(number)).getByRole('button', {
        name: `Edit work order ${number}`,
      });
      expect(edit.closest('td')).toHaveClass('row-actions');
    }
  });

  it('gives a Completed repair the Locked badge and no Edit button', async () => {
    await renderLoaded();

    const row = rowFor('WO-0004');
    expect(within(row).getByText('Locked')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
  });

  it('opens a prefilled Edit work order form', async () => {
    await renderLoaded();

    const form = await openEdit('WO-0002');

    expect(within(form).getByLabelText('Vehicle')).toHaveValue('2018 Toyota Corolla (MA ABC123)');
    expect(within(form).getByLabelText('Category')).toHaveValue('Engine');
    expect(within(form).getByLabelText('Description')).toHaveValue('Replace timing belt');
    expect(within(form).getByLabelText('Mechanic (optional)')).toHaveValue('m2');
    expect(within(form).getByLabelText('Status')).toHaveValue('Pending');
  });

  it('keeps only one edit form open at a time', async () => {
    await renderLoaded();
    await openEdit('WO-0001');

    await openEdit('WO-0002');

    expect(screen.queryByRole('form', { name: 'Edit work order WO-0001' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('form', { name: /^Edit work order/ })).toHaveLength(1);
  });

  it('sends only the changed fields, updates the row and closes the form', async () => {
    await renderLoaded();
    const form = await openEdit('WO-0002');
    api.updateRepair.mockResolvedValue({ ...REPAIRS[1], category: 'Body', mechanic: ALEX });
    set(form, 'Category', 'Body');
    set(form, 'Mechanic (optional)', 'm1');

    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.updateRepair).toHaveBeenCalledWith('r2', { category: 'Body', mechanic: 'm1' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: /^Edit work order/ })).not.toBeInTheDocument(),
    );
    const row = rowFor('WO-0002');
    expect(within(row).getByText('Body')).toBeInTheDocument();
    expect(within(row).getByText('Alex Rivera')).toBeInTheDocument();
  });

  it('updates the count cards after saving', async () => {
    await renderLoaded();
    expect(countIn('Unassigned')).toBe('1');
    expect(countIn('In Progress')).toBe('1');
    const form = await openEdit('WO-0002');
    api.updateRepair.mockResolvedValue({ ...REPAIRS[1], status: 'In Progress' });
    set(form, 'Status', 'In Progress');

    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(countIn('In Progress')).toBe('2'));
    expect(api.updateRepair).toHaveBeenCalledWith('r2', { status: 'In Progress' });
  });

  it('sends mechanic: null when Unassigned is chosen', async () => {
    await renderLoaded();
    const form = await openEdit('WO-0002');
    api.updateRepair.mockResolvedValue({ ...REPAIRS[1], mechanic: null });
    set(form, 'Mechanic (optional)', '');

    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(api.updateRepair).toHaveBeenCalledWith('r2', { mechanic: null }));
    await waitFor(() => expect(countIn('Unassigned')).toBe('2'));
    expect(within(rowFor('WO-0002')).getByText('Unassigned')).toBeInTheDocument();
  });

  it('Cancel closes the form and changes nothing', async () => {
    await renderLoaded();
    const form = await openEdit('WO-0002');
    set(form, 'Description', 'Something else');
    set(form, 'Category', 'Body');

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: /^Edit work order/ })).not.toBeInTheDocument();
    expect(api.updateRepair).not.toHaveBeenCalled();
    expect(within(rowFor('WO-0002')).getByText('Engine')).toBeInTheDocument();
  });

  it.each([
    [
      'no mechanic for In Progress',
      'A repair must have an assigned mechanic before it can be In Progress or Completed',
    ],
    ['an already-Completed repair', 'A completed repair cannot be changed'],
  ])("shows the server's message for %s and keeps the form open", async (_label, message) => {
    await renderLoaded();
    const form = await openEdit('WO-0001');
    api.updateRepair.mockRejectedValue(new Error(message));
    set(form, 'Status', 'In Progress');

    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('form', { name: 'Edit work order WO-0001' })).toBeInTheDocument();
    expect(countIn('In Progress')).toBe('1');
  });
});
