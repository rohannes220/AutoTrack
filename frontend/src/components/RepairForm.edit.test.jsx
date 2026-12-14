import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import RepairForm from './RepairForm.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listVehicles: vi.fn(),
    listMechanics: vi.fn(),
    createRepair: vi.fn(),
    updateRepair: vi.fn(),
  },
}));

const MECHANICS = [
  { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician', activeRepairs: 2 },
  { id: 'm2', name: 'Casey Brooks', position: 'Apprentice', activeRepairs: 0 },
];
const REPAIR = {
  id: 'r2',
  repairNumber: 'WO-0002',
  category: 'Electronics',
  description: 'Diagnose flickering dashboard lights',
  estimatedCost: 240,
  status: 'In Progress',
  dateReceived: '2026-12-11T00:00:00.000Z',
  expectedCompletionDate: '2026-12-15T00:00:00.000Z',
  notes: 'Customer reports it started after a battery swap',
  vehicle: {
    id: 'v1',
    make: 'Toyota',
    model: 'Corolla',
    year: 2018,
    state: 'CA',
    licensePlate: '8ABC123',
  },
  customer: { id: 'c1', name: 'Jordan Lee' },
  mechanic: { id: 'm2', name: 'Casey Brooks' },
};

async function renderEdit(repair = REPAIR) {
  const onSaved = vi.fn();
  const onCancel = vi.fn();
  render(<RepairForm repair={repair} onSaved={onSaved} onCancel={onCancel} />);
  const form = screen.getByRole('form', { name: `Edit work order ${repair.repairNumber}` });
  await within(form).findByRole('option', { name: /Alex Rivera/ });
  return { form, onSaved, onCancel };
}

const field = (form, label) => within(form).getByLabelText(label);
function set(form, label, value) {
  fireEvent.change(field(form, label), { target: { value } });
}
const save = (form) => fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

beforeEach(() => {
  api.listMechanics.mockResolvedValue(MECHANICS);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('RepairForm in edit mode', () => {
  it('is titled after the work order and prefilled with every editable field', async () => {
    const { form } = await renderEdit();

    expect(within(form).getByRole('heading', { name: 'Edit work order WO-0002' })).toBeVisible();
    expect(field(form, 'Category')).toHaveValue('Electronics');
    expect(field(form, 'Description')).toHaveValue('Diagnose flickering dashboard lights');
    expect(field(form, 'Estimated cost ($)')).toHaveValue(240);
    expect(field(form, 'Date received')).toHaveValue('2026-12-11');
    expect(field(form, 'Expected completion')).toHaveValue('2026-12-15');
    expect(field(form, 'Notes (optional)')).toHaveValue(
      'Customer reports it started after a battery swap',
    );
    expect(field(form, 'Mechanic (optional)')).toHaveValue('m2');
    expect(field(form, 'Status')).toHaveValue('In Progress');
  });

  it('offers Unassigned plus every mechanic, and the three statuses', async () => {
    const { form } = await renderEdit();

    const mechanics = within(field(form, 'Mechanic (optional)'))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(mechanics).toEqual([
      'Unassigned',
      'Alex Rivera (Lead Technician)',
      'Casey Brooks (Apprentice)',
    ]);
    const statuses = within(field(form, 'Status'))
      .getAllByRole('option')
      .map((option) => option.value);
    expect(statuses).toEqual(['Pending', 'In Progress', 'Completed']);
  });

  it('shows the vehicle read-only and does not load the vehicle list', async () => {
    const { form } = await renderEdit();

    const vehicle = field(form, 'Vehicle');
    expect(vehicle).toHaveValue('2018 Toyota Corolla (CA 8ABC123)');
    expect(vehicle).toHaveAttribute('readonly');
    expect(api.listVehicles).not.toHaveBeenCalled();
  });

  it('sends only the changed fields with updateRepair and reports the saved repair', async () => {
    const { form, onSaved } = await renderEdit();
    const saved = { ...REPAIR, description: 'Replace dashboard bulbs', estimatedCost: 310.5 };
    api.updateRepair.mockResolvedValue(saved);
    set(form, 'Description', '  Replace dashboard bulbs ');
    set(form, 'Estimated cost ($)', '310.50');
    set(form, 'Expected completion', '2026-12-18');

    save(form);

    await waitFor(() =>
      expect(api.updateRepair).toHaveBeenCalledWith('r2', {
        description: 'Replace dashboard bulbs',
        estimatedCost: 310.5,
        expectedCompletionDate: '2026-12-18',
      }),
    );
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(api.createRepair).not.toHaveBeenCalled();
  });

  it('sends a cleared note as an empty string', async () => {
    const { form } = await renderEdit();
    api.updateRepair.mockResolvedValue({ ...REPAIR, notes: '' });
    set(form, 'Notes (optional)', '');

    save(form);

    await waitFor(() => expect(api.updateRepair).toHaveBeenCalledWith('r2', { notes: '' }));
  });

  it('sends mechanic: null to unassign, matching the API', async () => {
    const { form } = await renderEdit({ ...REPAIR, status: 'Pending' });
    api.updateRepair.mockResolvedValue({ ...REPAIR, status: 'Pending', mechanic: null });
    set(form, 'Mechanic (optional)', '');

    save(form);

    await waitFor(() => expect(api.updateRepair).toHaveBeenCalledWith('r2', { mechanic: null }));
  });

  it('prefills Unassigned for a repair with no mechanic and can assign one', async () => {
    const { form } = await renderEdit({ ...REPAIR, status: 'Pending', mechanic: null });
    expect(field(form, 'Mechanic (optional)')).toHaveValue('');
    api.updateRepair.mockResolvedValue({ ...REPAIR, mechanic: MECHANICS[0] });
    set(form, 'Mechanic (optional)', 'm1');

    save(form);

    await waitFor(() => expect(api.updateRepair).toHaveBeenCalledWith('r2', { mechanic: 'm1' }));
  });

  it('asks before marking the repair Completed, because Completed is final', async () => {
    const { form } = await renderEdit();
    window.confirm.mockReturnValue(false);
    set(form, 'Status', 'Completed');

    save(form);

    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/WO-0002.*cannot be undone/));
    expect(api.updateRepair).not.toHaveBeenCalled();
  });

  it('closes without a request when nothing changed', async () => {
    const { form, onCancel } = await renderEdit();

    save(form);

    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect(api.updateRepair).not.toHaveBeenCalled();
  });

  it("shows the server's message when the update is rejected", async () => {
    const { form, onSaved } = await renderEdit();
    const message =
      'A repair must have an assigned mechanic before it can be In Progress or Completed';
    api.updateRepair.mockRejectedValue(new Error(message));
    set(form, 'Mechanic (optional)', '');

    save(form);

    expect(await within(form).findByRole('alert')).toHaveTextContent(message);
    expect(onSaved).not.toHaveBeenCalled();
    expect(within(form).getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });

  it('still opens as the New repair form without a repair', async () => {
    api.listVehicles.mockResolvedValue([]);

    render(<RepairForm onCreated={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByRole('form', { name: 'New repair' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
    await waitFor(() => expect(api.listVehicles).toHaveBeenCalled());
  });
});
