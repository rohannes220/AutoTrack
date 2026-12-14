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
  repair(2),
  repair(3, { mechanic: CASEY }),
  repair(4, { mechanic: ALEX, status: 'In Progress' }),
  repair(5, { mechanic: ALEX, status: 'Completed' }),
];

function countIn(name) {
  return within(screen.getByRole('group', { name })).getByTestId('count').textContent;
}

function rowFor(repairNumber) {
  return screen.getByRole('row', { name: new RegExp(repairNumber) });
}

async function renderLoaded(repairs = REPAIRS) {
  api.listRepairs.mockResolvedValue(repairs);
  render(<RepairsTab />);
  await screen.findByRole('table', { name: 'Repairs' });
}

beforeEach(() => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('RepairsTab: loading', () => {
  it('shows a loading message, then the repairs', async () => {
    api.listRepairs.mockResolvedValue(REPAIRS);

    render(<RepairsTab />);

    expect(screen.getByText('Loading repairs…')).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Repairs' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(REPAIRS.length + 1);
  });

  it('shows vehicle, customer, and mechanic details in each row', async () => {
    await renderLoaded();

    const row = rowFor('WO-0004');
    expect(within(row).getByText('2018 Toyota Corolla (MA ABC123)')).toBeInTheDocument();
    expect(within(row).getByText('Jordan Lee')).toBeInTheDocument();
    expect(within(row).getByText('Alex Rivera')).toBeInTheDocument();
  });

  it('shows an alert when loading fails', async () => {
    api.listRepairs.mockRejectedValue(new Error('Invalid or expired token'));

    render(<RepairsTab />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or expired token');
  });

  it('says so when there are no repairs', async () => {
    api.listRepairs.mockResolvedValue([]);

    render(<RepairsTab />);

    expect(await screen.findByText('No repairs yet.')).toBeInTheDocument();
  });
});

describe('RepairsTab: count cards', () => {
  it('counts unassigned, In Progress, and Completed repairs', async () => {
    await renderLoaded();

    expect(countIn('Unassigned')).toBe('2');
    expect(countIn('In Progress')).toBe('1');
    expect(countIn('Completed')).toBe('1');
  });
});

describe('RepairsTab: status filter', () => {
  it('starts on All', async () => {
    await renderLoaded();

    const filters = screen.getByRole('group', { name: 'Filter by status' });
    expect(within(filters).getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows only repairs with the chosen status, and All restores them', async () => {
    await renderLoaded();
    const filters = screen.getByRole('group', { name: 'Filter by status' });

    fireEvent.click(within(filters).getByRole('button', { name: 'Pending' }));

    expect(within(filters).getByRole('button', { name: 'Pending' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getAllByRole('row')).toHaveLength(3 + 1);
    expect(screen.queryByRole('row', { name: /WO-0004/ })).not.toBeInTheDocument();

    fireEvent.click(within(filters).getByRole('button', { name: 'All' }));

    expect(screen.getAllByRole('row')).toHaveLength(REPAIRS.length + 1);
  });

  it('says so when no repair matches the filter', async () => {
    await renderLoaded([repair(1)]);

    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));

    expect(screen.getByText('No repairs match this filter.')).toBeInTheDocument();
  });
});

describe('RepairsTab: row actions', () => {
  it('offers "Assign to me" only on unassigned rows', async () => {
    await renderLoaded();

    expect(
      within(rowFor('WO-0001')).getByRole('button', { name: 'Assign WO-0001 to me' }),
    ).toBeVisible();
    expect(within(rowFor('WO-0003')).queryByRole('button', { name: /Assign/ })).toBeNull();
    expect(within(rowFor('WO-0001')).queryByRole('combobox')).toBeNull();
  });

  it('assigns the repair to the signed-in mechanic', async () => {
    await renderLoaded();
    api.updateRepair.mockResolvedValue({ ...REPAIRS[0], mechanic: ALEX });

    fireEvent.click(screen.getByRole('button', { name: 'Assign WO-0001 to me' }));

    expect(api.updateRepair).toHaveBeenCalledWith('r1', { mechanic: 'm1' });
    expect(
      await within(rowFor('WO-0001')).findByRole('combobox', { name: 'Status for WO-0001' }),
    ).toHaveValue('Pending');
    expect(within(rowFor('WO-0001')).getByText('Alex Rivera')).toBeInTheDocument();
    expect(countIn('Unassigned')).toBe('1');
  });

  it('gives assigned rows a status dropdown with the three statuses', async () => {
    await renderLoaded();

    const select = screen.getByRole('combobox', { name: 'Status for WO-0004' });
    expect(select).toHaveValue('In Progress');
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Pending', 'In Progress', 'Completed']);
  });

  it('changes the status and updates the counts', async () => {
    await renderLoaded();
    api.updateRepair.mockResolvedValue({ ...REPAIRS[2], status: 'In Progress' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for WO-0003' }), {
      target: { value: 'In Progress' },
    });

    expect(api.updateRepair).toHaveBeenCalledWith('r3', { status: 'In Progress' });
    await waitFor(() => expect(countIn('In Progress')).toBe('2'));
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('asks before completing, and does nothing if cancelled', async () => {
    await renderLoaded();
    window.confirm.mockReturnValue(false);

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for WO-0004' }), {
      target: { value: 'Completed' },
    });

    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/WO-0004.*cannot be undone/));
    expect(api.updateRepair).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Status for WO-0004' })).toHaveValue('In Progress');
  });

  it('locks a repair once it is completed', async () => {
    await renderLoaded();
    api.updateRepair.mockResolvedValue({ ...REPAIRS[3], status: 'Completed' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for WO-0004' }), {
      target: { value: 'Completed' },
    });

    await waitFor(() =>
      expect(within(rowFor('WO-0004')).queryByRole('combobox')).not.toBeInTheDocument(),
    );
    expect(within(rowFor('WO-0004')).getByText('Locked')).toBeInTheDocument();
    expect(countIn('Completed')).toBe('2');
  });

  it('shows Completed rows as locked, with no actions', async () => {
    await renderLoaded();

    const row = rowFor('WO-0005');
    expect(within(row).queryByRole('combobox')).toBeNull();
    expect(within(row).queryByRole('button')).toBeNull();
    expect(within(row).getByText('Locked')).toBeInTheDocument();
  });

  it("shows the server's message and keeps the old status when an update fails", async () => {
    await renderLoaded();
    api.updateRepair.mockRejectedValue(
      new Error(
        'A repair must have an assigned mechanic before it can be In Progress or Completed',
      ),
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for WO-0003' }), {
      target: { value: 'In Progress' },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('must have an assigned mechanic');
    expect(screen.getByRole('combobox', { name: 'Status for WO-0003' })).toHaveValue('Pending');
  });
});

describe('RepairsTab: new repair', () => {
  it('opens the New repair form, adds the created repair, and closes the form', async () => {
    await renderLoaded();
    api.listVehicles.mockResolvedValue([]);
    api.listMechanics.mockResolvedValue([]);
    const toggle = screen.getByRole('button', { name: '+ New repair' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);

    const form = await screen.findByRole('form', { name: 'New repair' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    api.createRepair.mockResolvedValue(repair(6));
    fireEvent.change(within(form).getByLabelText('Description'), { target: { value: 'x' } });
    fireEvent.submit(form);

    expect(await screen.findByRole('row', { name: /WO-0006/ })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'New repair' })).not.toBeInTheDocument();
    expect(countIn('Unassigned')).toBe('3');
  });
});
