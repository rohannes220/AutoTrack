import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import CustomersTab from './CustomersTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listCustomers: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    deleteCustomer: vi.fn(),
  },
}));

const JORDAN = { id: 'c1', name: 'Jordan Lee', email: 'jordan@example.test', phone: '555-0100' };
const SAM = { id: 'c2', name: 'Sam Patel', email: 'sam@example.test', phone: '555-0199' };

async function renderLoaded() {
  render(<CustomersTab />);
  await screen.findByRole('table', { name: 'Customers' });
}

beforeEach(() => {
  api.listCustomers.mockResolvedValue([JORDAN, SAM]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('searching customers', () => {
  it('asks the API for matching customers and shows only them', async () => {
    await renderLoaded();
    api.listCustomers.mockResolvedValue([SAM]);

    fireEvent.change(screen.getByLabelText('Search customers'), { target: { value: 'pat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => expect(api.listCustomers).toHaveBeenLastCalledWith('pat'));
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /Jordan Lee/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('row', { name: /Sam Patel/ })).toBeInTheDocument();
  });

  it('says when nothing matches', async () => {
    await renderLoaded();
    api.listCustomers.mockResolvedValue([]);

    fireEvent.change(screen.getByLabelText('Search customers'), { target: { value: 'zzz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('No customers match "zzz".')).toBeInTheDocument();
  });
});

describe('editing a customer', () => {
  it("opens a form filled with the customer's details and saves only what changed", async () => {
    await renderLoaded();
    api.updateCustomer.mockResolvedValue({ ...JORDAN, phone: '555-0222' });

    fireEvent.click(screen.getByRole('button', { name: 'Edit Jordan Lee' }));
    const form = await screen.findByRole('form', { name: 'Edit Jordan Lee' });
    expect(within(form).getByLabelText('Name')).toHaveValue('Jordan Lee');
    expect(within(form).getByLabelText('Email')).toHaveValue('jordan@example.test');
    fireEvent.change(within(form).getByLabelText('Phone (optional)'), {
      target: { value: '555-0222' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.updateCustomer).toHaveBeenCalledWith('c1', { phone: '555-0222' }),
    );
    const row = await screen.findByRole('row', { name: /Jordan Lee/ });
    expect(within(row).getByText('555-0222')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Edit Jordan Lee' })).not.toBeInTheDocument();
  });

  it('sends a new temporary password only when one is typed', async () => {
    await renderLoaded();
    api.updateCustomer.mockResolvedValue(JORDAN);

    fireEvent.click(screen.getByRole('button', { name: 'Edit Jordan Lee' }));
    const form = await screen.findByRole('form', { name: 'Edit Jordan Lee' });
    fireEvent.change(within(form).getByLabelText('New temporary password (optional)'), {
      target: { value: 'reset-pass-1' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.updateCustomer).toHaveBeenCalledWith('c1', { temporaryPassword: 'reset-pass-1' }),
    );
  });

  it("shows the server's message and keeps the form open when saving fails", async () => {
    await renderLoaded();
    api.updateCustomer.mockRejectedValue(new Error('A customer with this email already exists'));

    fireEvent.click(screen.getByRole('button', { name: 'Edit Jordan Lee' }));
    const form = await screen.findByRole('form', { name: 'Edit Jordan Lee' });
    fireEvent.change(within(form).getByLabelText('Email'), {
      target: { value: 'sam@example.test' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('already exists');
  });

  it('closes without saving when nothing changed', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Jordan Lee' }));
    const form = await screen.findByRole('form', { name: 'Edit Jordan Lee' });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Edit Jordan Lee' })).not.toBeInTheDocument(),
    );
    expect(api.updateCustomer).not.toHaveBeenCalled();
  });
});

describe('deleting a customer', () => {
  it('deletes after confirmation and removes the row', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.deleteCustomer.mockResolvedValue(undefined);
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Sam Patel' }));

    await waitFor(() => expect(api.deleteCustomer).toHaveBeenCalledWith('c2'));
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /Sam Patel/ })).not.toBeInTheDocument(),
    );
  });

  it('does nothing when the mechanic cancels', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Sam Patel' }));

    expect(api.deleteCustomer).not.toHaveBeenCalled();
    expect(screen.getByRole('row', { name: /Sam Patel/ })).toBeInTheDocument();
  });

  it("shows the server's reason when the customer cannot be deleted", async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.deleteCustomer.mockRejectedValue(
      new Error('This customer still owns vehicles; relink them before deleting'),
    );
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Jordan Lee' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('still owns vehicles');
    expect(screen.getByRole('row', { name: /Jordan Lee/ })).toBeInTheDocument();
  });
});
