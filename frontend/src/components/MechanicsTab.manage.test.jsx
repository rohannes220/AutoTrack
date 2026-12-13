import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import MechanicsTab from './MechanicsTab.jsx';

// US-07: mechanics can add, edit and delete mechanic accounts from the Mechanics tab.
vi.mock('../services/apiClient.js', () => ({
  api: {
    listMechanics: vi.fn(),
    listMechanicRepairs: vi.fn(),
    createMechanic: vi.fn(),
    updateMechanic: vi.fn(),
    deleteMechanic: vi.fn(),
  },
}));

const ALEX = { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician', activeRepairs: 2 };
const CASEY = { id: 'm2', name: 'Casey Brooks', position: 'Apprentice', activeRepairs: 0 };

async function renderLoaded() {
  render(<MechanicsTab />);
  await screen.findByRole('list', { name: 'Mechanics' });
}

beforeEach(() => {
  api.listMechanics.mockResolvedValue([ALEX, CASEY]);
});
afterEach(() => {
  vi.clearAllMocks();
});

describe('adding a mechanic', () => {
  function fillForm(form) {
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Dana Kim' } });
    fireEvent.change(within(form).getByLabelText('Position'), {
      target: { value: 'Body Specialist' },
    });
    fireEvent.change(within(form).getByLabelText('Email'), {
      target: { value: 'dana.kim@autotrack.test' },
    });
    fireEvent.change(within(form).getByLabelText('Temporary password'), {
      target: { value: 'temporary-pass-1' },
    });
  }

  it('creates the mechanic and shows a new card', async () => {
    api.createMechanic.mockResolvedValue({
      id: 'm3',
      name: 'Dana Kim',
      position: 'Body Specialist',
      email: 'dana.kim@autotrack.test',
    });
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Add mechanic' }));
    const form = await screen.findByRole('form', { name: 'New mechanic' });
    fillForm(form);
    fireEvent.click(within(form).getByRole('button', { name: 'Save mechanic' }));

    await waitFor(() =>
      expect(api.createMechanic).toHaveBeenCalledWith({
        name: 'Dana Kim',
        position: 'Body Specialist',
        email: 'dana.kim@autotrack.test',
        temporaryPassword: 'temporary-pass-1',
      }),
    );
    const card = await screen.findByRole('article', { name: 'Dana Kim' });
    expect(within(card).getByText('Body Specialist')).toBeInTheDocument();
    expect(within(card).getByText('0 active repairs')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'New mechanic' })).not.toBeInTheDocument();
  });

  it("shows the server's message and keeps the form open when creating fails", async () => {
    api.createMechanic.mockRejectedValue(new Error('A mechanic with this email already exists'));
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Add mechanic' }));
    const form = await screen.findByRole('form', { name: 'New mechanic' });
    fillForm(form);
    fireEvent.click(within(form).getByRole('button', { name: 'Save mechanic' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('already exists');
    expect(screen.queryByRole('article', { name: 'Dana Kim' })).not.toBeInTheDocument();
  });

  it('closes the form without saving on Cancel', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Add mechanic' }));
    const form = await screen.findByRole('form', { name: 'New mechanic' });
    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'New mechanic' })).not.toBeInTheDocument();
    expect(api.createMechanic).not.toHaveBeenCalled();
  });

  it('offers the form even when there are no mechanics yet', async () => {
    api.listMechanics.mockResolvedValue([]);

    render(<MechanicsTab />);

    expect(await screen.findByText('No mechanics yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add mechanic' })).toBeInTheDocument();
  });
});

describe('editing a mechanic', () => {
  async function openEdit(name) {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
    return screen.findByRole('form', { name: `Edit ${name}` });
  }

  it("opens a form with the mechanic's details and sends only what changed", async () => {
    api.updateMechanic.mockResolvedValue({
      id: 'm2',
      name: 'Casey Brooks',
      position: 'Technician',
      email: 'casey.brooks@autotrack.test',
    });
    const form = await openEdit('Casey Brooks');

    expect(within(form).getByLabelText('Name')).toHaveValue('Casey Brooks');
    expect(within(form).getByLabelText('Position')).toHaveValue('Apprentice');
    expect(within(form).getByLabelText('New email (optional)')).toHaveValue('');
    fireEvent.change(within(form).getByLabelText('Position'), {
      target: { value: 'Technician' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.updateMechanic).toHaveBeenCalledWith('m2', { position: 'Technician' }),
    );
    const card = await screen.findByRole('article', { name: 'Casey Brooks' });
    expect(within(card).getByText('Technician')).toBeInTheDocument();
    expect(within(card).getByText('0 active repairs')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Edit Casey Brooks' })).not.toBeInTheDocument();
  });

  it('sends a new email only when one is typed', async () => {
    api.updateMechanic.mockResolvedValue({ ...CASEY, email: 'casey.new@autotrack.test' });
    const form = await openEdit('Casey Brooks');

    fireEvent.change(within(form).getByLabelText('New email (optional)'), {
      target: { value: 'casey.new@autotrack.test' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.updateMechanic).toHaveBeenCalledWith('m2', {
        email: 'casey.new@autotrack.test',
      }),
    );
  });

  it("shows the server's message and keeps the form open when saving fails", async () => {
    api.updateMechanic.mockRejectedValue(new Error('A mechanic with this email already exists'));
    const form = await openEdit('Casey Brooks');

    fireEvent.change(within(form).getByLabelText('New email (optional)'), {
      target: { value: 'alex.rivera@autotrack.test' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('already exists');
  });

  it('closes without saving when nothing changed', async () => {
    const form = await openEdit('Alex Rivera');

    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Edit Alex Rivera' })).not.toBeInTheDocument(),
    );
    expect(api.updateMechanic).not.toHaveBeenCalled();
  });
});
