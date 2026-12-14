import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import CustomerPortal from './CustomerPortal.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { listMyVehicles: vi.fn(), listMyRepairs: vi.fn(), getMyRepair: vi.fn() },
}));

const SEDAN = {
  id: 'v1',
  year: 2018,
  make: 'Toyota',
  model: 'Corolla',
  state: 'CA',
  licensePlate: '8ABC123',
};
const TRUCK = {
  id: 'v2',
  year: 2021,
  make: 'Ford',
  model: 'F-150',
  state: 'CA',
  licensePlate: '7TRK456',
};

const OIL = {
  id: 'r1',
  repairNumber: 'WO-0001',
  category: 'Oil',
  description: 'Oil and filter change',
  estimatedCost: 89.99,
  status: 'Completed',
  dateReceived: '2026-11-23T00:00:00.000Z',
  expectedCompletionDate: '2026-11-24T00:00:00.000Z',
  vehicle: SEDAN,
  mechanic: { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician' },
};
const LIGHTS = {
  ...OIL,
  id: 'r2',
  repairNumber: 'WO-0002',
  category: 'Electronics',
  description: 'Diagnose flickering dashboard lights',
  estimatedCost: 240,
  status: 'In Progress',
  expectedCompletionDate: '2026-12-14T00:00:00.000Z',
};

beforeEach(() => {
  api.listMyVehicles.mockResolvedValue([SEDAN, TRUCK]);
  api.listMyRepairs.mockResolvedValue([OIL, LIGHTS]);
  api.getMyRepair.mockImplementation(async (id) => [OIL, LIGHTS].find((r) => r.id === id));
});
afterEach(() => {
  vi.clearAllMocks();
});

async function renderLoaded() {
  render(<CustomerPortal />);
  return screen.findByRole('heading', { name: 'My vehicles' });
}

describe('My vehicles page', () => {
  it('lists each vehicle with its repairs, status, estimate and expected completion', async () => {
    await renderLoaded();

    const sedan = screen.getByRole('region', { name: '2018 Toyota Corolla (CA 8ABC123)' });
    expect(within(sedan).getByText('WO-0002')).toBeInTheDocument();
    expect(within(sedan).getByText('In Progress')).toBeInTheDocument();
    expect(within(sedan).getByText('$240.00')).toBeInTheDocument();
    expect(within(sedan).getByText('2026-12-14')).toBeInTheDocument();
    expect(within(sedan).getByText('Completed')).toBeInTheDocument();
  });

  it('says when a vehicle has no repairs', async () => {
    await renderLoaded();

    const truck = screen.getByRole('region', { name: '2021 Ford F-150 (CA 7TRK456)' });
    expect(within(truck).getByText('No repairs on record for this vehicle.')).toBeInTheDocument();
  });

  it('says when the customer has no vehicles', async () => {
    api.listMyVehicles.mockResolvedValue([]);
    api.listMyRepairs.mockResolvedValue([]);

    await renderLoaded();

    expect(screen.getByText(/no vehicles on file/i)).toBeInTheDocument();
  });

  it('shows an error when loading fails', async () => {
    api.listMyRepairs.mockRejectedValue(new Error('Network down'));

    render(<CustomerPortal />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
  });

  it('reloads the latest statuses on Refresh', async () => {
    await renderLoaded();
    api.listMyRepairs.mockResolvedValue([OIL, { ...LIGHTS, status: 'Completed' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    const sedan = screen.getByRole('region', { name: '2018 Toyota Corolla (CA 8ABC123)' });
    await waitFor(() => expect(within(sedan).getAllByText('Completed')).toHaveLength(2));
  });

  it('offers no way to change anything', async () => {
    await renderLoaded();

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /edit|delete|save|update/i }),
    ).not.toBeInTheDocument();
  });
});

describe('Repair details page', () => {
  it('opens from the list and shows every detail of the repair', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View details for WO-0002' }));

    expect(await screen.findByRole('heading', { name: 'Repair WO-0002' })).toBeInTheDocument();
    expect(api.getMyRepair).toHaveBeenCalledWith('r2');
    const details = screen.getByRole('definition', { name: 'Status' });
    expect(details).toHaveTextContent('In Progress');
    expect(screen.getByRole('definition', { name: 'Estimated cost' })).toHaveTextContent('$240.00');
    expect(screen.getByRole('definition', { name: 'Expected completion' })).toHaveTextContent(
      '2026-12-14',
    );
    expect(screen.getByRole('definition', { name: 'Mechanic' })).toHaveTextContent('Alex Rivera');
    expect(screen.getByRole('definition', { name: 'Vehicle' })).toHaveTextContent('Toyota Corolla');
  });

  it('shows Unassigned when no mechanic is assigned yet', async () => {
    api.getMyRepair.mockResolvedValue({ ...LIGHTS, status: 'Pending', mechanic: null });
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View details for WO-0002' }));

    expect(await screen.findByRole('definition', { name: 'Mechanic' })).toHaveTextContent(
      'Unassigned',
    );
  });

  it('goes back to My vehicles', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'View details for WO-0001' }));
    await screen.findByRole('heading', { name: 'Repair WO-0001' });

    fireEvent.click(screen.getByRole('button', { name: 'Back to my vehicles' }));

    expect(await screen.findByRole('heading', { name: 'My vehicles' })).toBeInTheDocument();
  });

  it('shows an error when the repair cannot be loaded', async () => {
    api.getMyRepair.mockRejectedValue(new Error('Repair not found'));
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View details for WO-0001' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Repair not found');
    expect(screen.getByRole('button', { name: 'Back to my vehicles' })).toBeInTheDocument();
  });
});
