import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import CustomersTab from './CustomersTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: {
    listCustomers: vi.fn(),
    createCustomer: vi.fn(),
  },
}));

const CUSTOMERS = [
  { id: 'c1', name: 'Jordan Lee', email: 'jordan@example.test', phone: '555-0100' },
];

async function renderLoaded() {
  render(<CustomersTab />);
  await screen.findByRole('table', { name: 'Customers' });
}

async function openForm() {
  fireEvent.click(screen.getByRole('button', { name: 'Add customer' }));
  return screen.findByRole('form', { name: 'New customer' });
}

function fillForm(form, { phone = '555-0199' } = {}) {
  const set = (label, value) =>
    fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  set('Name', 'Sam Patel');
  set('Email', 'sam@example.test');
  set('Phone (optional)', phone);
  set('Temporary password', 'welcome-2026');
}

beforeEach(() => {
  api.listCustomers.mockResolvedValue(CUSTOMERS);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('CustomersTab', () => {
  it('shows a loading message, then a table of customers', async () => {
    render(<CustomersTab />);

    expect(screen.getByText('Loading customers…')).toBeInTheDocument();
    const row = await screen.findByRole('row', { name: /Jordan Lee/ });
    expect(within(row).getByText('jordan@example.test')).toBeInTheDocument();
    expect(within(row).getByText('555-0100')).toBeInTheDocument();
  });

  it('says so when there are no customers', async () => {
    api.listCustomers.mockResolvedValue([]);

    render(<CustomersTab />);

    expect(await screen.findByText('No customers yet.')).toBeInTheDocument();
  });

  it('shows an alert when loading fails', async () => {
    api.listCustomers.mockRejectedValue(new Error('Forbidden'));

    render(<CustomersTab />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
  });

  it('opens a New customer form with labeled inputs and a masked password', async () => {
    await renderLoaded();

    const form = await openForm();

    expect(screen.getByRole('button', { name: 'Add customer' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(form).getByLabelText('Name')).toBeInTheDocument();
    expect(within(form).getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(within(form).getByLabelText('Phone (optional)')).toHaveAttribute('type', 'tel');
    expect(within(form).getByLabelText('Temporary password')).toHaveAttribute('type', 'password');
  });

  it('creates the customer, adds them to the table, and closes the form', async () => {
    await renderLoaded();
    const form = await openForm();
    api.createCustomer.mockResolvedValue({
      id: 'c2',
      name: 'Sam Patel',
      email: 'sam@example.test',
      phone: '555-0199',
    });
    fillForm(form);

    fireEvent.click(within(form).getByRole('button', { name: 'Save customer' }));

    await waitFor(() =>
      expect(api.createCustomer).toHaveBeenCalledWith({
        name: 'Sam Patel',
        email: 'sam@example.test',
        phone: '555-0199',
        temporaryPassword: 'welcome-2026',
      }),
    );
    expect(await screen.findByRole('row', { name: /Sam Patel/ })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'New customer' })).not.toBeInTheDocument();
  });

  it('leaves out an empty phone', async () => {
    await renderLoaded();
    const form = await openForm();
    api.createCustomer.mockResolvedValue({ id: 'c2', name: 'Sam Patel', email: 'x' });
    fillForm(form, { phone: '  ' });

    fireEvent.click(within(form).getByRole('button', { name: 'Save customer' }));

    await waitFor(() => expect(api.createCustomer).toHaveBeenCalled());
    expect(api.createCustomer.mock.calls[0][0]).not.toHaveProperty('phone');
  });

  it("shows the server's message and keeps the form open when saving fails", async () => {
    await renderLoaded();
    const form = await openForm();
    api.createCustomer.mockRejectedValue(new Error('A customer with this email already exists'));
    fillForm(form);

    fireEvent.click(within(form).getByRole('button', { name: 'Save customer' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('already exists');
    expect(screen.getByRole('form', { name: 'New customer' })).toBeInTheDocument();
  });

  it('closes the form on Cancel', async () => {
    await renderLoaded();
    const form = await openForm();

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'New customer' })).not.toBeInTheDocument();
  });
});
