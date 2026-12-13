import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import MechanicsTab from './MechanicsTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { listMechanics: vi.fn(), listMechanicRepairs: vi.fn() },
}));

const MECHANICS = [
  { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician', activeRepairs: 1 },
  { id: 'm2', name: 'Casey Kim', position: 'Apprentice', activeRepairs: 0 },
];
const VEHICLE = {
  year: 2018,
  make: 'Toyota',
  model: 'Corolla',
  state: 'CA',
  licensePlate: '8ABC123',
};
const ALEX_REPAIRS = [
  {
    id: 'r1',
    repairNumber: 'WO-0001',
    status: 'Completed',
    category: 'Oil',
    vehicle: VEHICLE,
    customer: { name: 'Jordan Lee' },
    expectedCompletionDate: '2026-11-24T00:00:00.000Z',
  },
  {
    id: 'r2',
    repairNumber: 'WO-0011',
    status: 'Pending',
    category: 'Engine',
    vehicle: VEHICLE,
    customer: { name: 'Jordan Lee' },
    expectedCompletionDate: '2026-12-15T00:00:00.000Z',
  },
];

beforeEach(() => {
  api.listMechanics.mockResolvedValue(MECHANICS);
  api.listMechanicRepairs.mockImplementation(async (id) => ({
    mechanic: MECHANICS.find((m) => m.id === id),
    repairs: id === 'm1' ? ALEX_REPAIRS : [],
  }));
});
afterEach(() => {
  vi.clearAllMocks();
});

async function card(name) {
  return screen.findByRole('article', { name });
}

describe("MechanicsTab: a mechanic's assigned repairs", () => {
  it('loads and shows the repairs when View repairs is pressed', async () => {
    render(<MechanicsTab />);
    const alex = await card('Alex Rivera');
    const toggle = within(alex).getByRole('button', { name: 'View repairs for Alex Rivera' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(api.listMechanicRepairs).not.toHaveBeenCalled();

    fireEvent.click(toggle);

    const table = await within(alex).findByRole('table', {
      name: 'Repairs assigned to Alex Rivera',
    });
    expect(api.listMechanicRepairs).toHaveBeenCalledWith('m1');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const row = within(table).getByRole('row', { name: /WO-0011/ });
    expect(row).toHaveTextContent('Pending');
    expect(row).toHaveTextContent('2018 Toyota Corolla (CA 8ABC123)');
    expect(row).toHaveTextContent('Jordan Lee');
    expect(row).toHaveTextContent('2026-12-15');
    expect(within(table).getByRole('row', { name: /WO-0001/ })).toHaveTextContent('Completed');
  });

  it('hides the repairs again on a second press', async () => {
    render(<MechanicsTab />);
    const alex = await card('Alex Rivera');
    const toggle = within(alex).getByRole('button', { name: 'View repairs for Alex Rivera' });
    fireEvent.click(toggle);
    await within(alex).findByRole('table');

    fireEvent.click(toggle);

    expect(within(alex).queryByRole('table')).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('says when a mechanic has no assigned repairs', async () => {
    render(<MechanicsTab />);
    const casey = await card('Casey Kim');

    fireEvent.click(within(casey).getByRole('button', { name: 'View repairs for Casey Kim' }));

    expect(await within(casey).findByText('No repairs assigned.')).toBeInTheDocument();
  });

  it('shows an error inside the card when loading fails', async () => {
    api.listMechanicRepairs.mockRejectedValue(new Error('Mechanic not found'));
    render(<MechanicsTab />);
    const alex = await card('Alex Rivera');

    fireEvent.click(within(alex).getByRole('button', { name: 'View repairs for Alex Rivera' }));

    expect(await within(alex).findByRole('alert')).toHaveTextContent('Mechanic not found');
  });
});
