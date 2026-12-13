import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import RepairsTab from './RepairsTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  getCurrentMechanicId: () => 'm1',
  api: {
    listRepairs: vi.fn(),
    updateRepair: vi.fn(),
    deleteRepair: vi.fn(),
    createRepair: vi.fn(),
    listVehicles: vi.fn(),
    listMechanics: vi.fn(),
  },
}));

const ALEX = { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician' };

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
  repair(2, { mechanic: ALEX, status: 'In Progress' }),
  repair(3, { mechanic: ALEX, status: 'Completed' }),
];

function rowFor(repairNumber) {
  return screen.getByRole('row', { name: new RegExp(repairNumber) });
}

function countIn(name) {
  return within(screen.getByRole('group', { name })).getByTestId('count').textContent;
}

async function renderLoaded() {
  api.listRepairs.mockResolvedValue(REPAIRS);
  render(<RepairsTab />);
  await screen.findByRole('table', { name: 'Repairs' });
}

function askToDelete(repairNumber) {
  fireEvent.click(
    within(rowFor(repairNumber)).getByRole('button', { name: `Delete ${repairNumber}` }),
  );
  return screen.getByRole('alertdialog', { name: `Delete work order ${repairNumber}?` });
}

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('RepairsTab: deleting a repair', () => {
  it('shows a Delete button for Pending and In Progress repairs only', async () => {
    await renderLoaded();

    expect(
      within(rowFor('WO-0001')).getByRole('button', { name: 'Delete WO-0001' }),
    ).toBeInTheDocument();
    expect(
      within(rowFor('WO-0002')).getByRole('button', { name: 'Delete WO-0002' }),
    ).toBeInTheDocument();
    expect(
      within(rowFor('WO-0003')).queryByRole('button', { name: /delete/i }),
    ).not.toBeInTheDocument();
  });

  it('asks for confirmation before deleting and does not call the API yet', async () => {
    await renderLoaded();

    const dialog = askToDelete('WO-0001');

    expect(dialog).toHaveTextContent("Delete work order WO-0001? This can't be undone.");
    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(api.deleteRepair).not.toHaveBeenCalled();
  });

  it('Confirm deletes the repair and removes it from the table and counts', async () => {
    api.deleteRepair.mockResolvedValue(undefined);
    await renderLoaded();
    expect(countIn('In Progress')).toBe('1');

    const dialog = askToDelete('WO-0002');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /WO-0002/ })).not.toBeInTheDocument(),
    );
    expect(api.deleteRepair).toHaveBeenCalledWith('r2');
    expect(countIn('In Progress')).toBe('0');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('Cancel closes the confirmation without deleting anything', async () => {
    await renderLoaded();

    const dialog = askToDelete('WO-0001');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(api.deleteRepair).not.toHaveBeenCalled();
    expect(rowFor('WO-0001')).toBeInTheDocument();
  });

  it('shows the server error and keeps the repair when the delete fails', async () => {
    api.deleteRepair.mockRejectedValue(new Error('A completed repair cannot be deleted'));
    await renderLoaded();

    const dialog = askToDelete('WO-0001');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A completed repair cannot be deleted',
    );
    expect(rowFor('WO-0001')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
