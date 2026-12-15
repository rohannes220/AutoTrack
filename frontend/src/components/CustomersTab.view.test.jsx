import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import CustomersTab from './CustomersTab.jsx';

// Issue #24 (US-03): View shows a customer's details and the vehicles they own.
vi.mock('../services/apiClient.js', () => ({
  api: {
    listCustomers: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    deleteCustomer: vi.fn(),
    getCustomer: vi.fn(),
  },
}));

const JORDAN = {
  id: 'c1',
  name: 'Jordan Lee',
  email: 'jordan@example.test',
  phone: '510-555-0100',
};
const SAM = { id: 'c2', name: 'Sam Patel', email: 'sam@example.test', phone: '415-555-0101' };
const COROLLA = {
  id: 'v1',
  year: 2018,
  make: 'Toyota',
  model: 'Corolla',
  color: 'Blue',
  state: 'CA',
  licensePlate: '8ABC123',
};
const F150 = {
  id: 'v2',
  year: 2021,
  make: 'Ford',
  model: 'F-150',
  color: 'Black',
  state: 'CA',
  licensePlate: '7TRK456',
};

async function renderLoaded() {
  render(<CustomersTab />);
  await screen.findByRole('table', { name: 'Customers' });
}

function details(name) {
  return screen.findByRole('region', { name: `Customer: ${name}` });
}

beforeEach(() => {
  api.listCustomers.mockResolvedValue([JORDAN, SAM]);
  api.getCustomer.mockImplementation(async (id) =>
    id === 'c1' ? { customer: JORDAN, vehicles: [COROLLA, F150] } : { customer: SAM, vehicles: [] },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('viewing a customer', () => {
  it("shows the customer's contact details and the vehicles they own", async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));

    const panel = await details('Jordan Lee');
    expect(api.getCustomer).toHaveBeenCalledWith('c1');
    expect(panel).toHaveTextContent('jordan@example.test');
    expect(panel).toHaveTextContent('510-555-0100');
    const table = await within(panel).findByRole('table', { name: 'Vehicles owned by Jordan Lee' });
    const corolla = within(table).getByRole('row', { name: /8ABC123/ });
    expect(corolla).toHaveTextContent('2018');
    expect(corolla).toHaveTextContent('Toyota');
    expect(corolla).toHaveTextContent('Corolla');
    expect(corolla).toHaveTextContent('Blue');
    expect(corolla).toHaveTextContent('CA');
    expect(within(table).getByRole('row', { name: /7TRK456/ })).toHaveTextContent('F-150');
  });

  it('says when the customer has no vehicles', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View Sam Patel' }));

    const panel = await details('Sam Patel');
    expect(await within(panel).findByText('No vehicles on file.')).toBeInTheDocument();
  });

  it('shows a loading message, then the vehicles', async () => {
    let resolve;
    api.getCustomer.mockReturnValue(new Promise((r) => (resolve = r)));
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));

    const panel = await details('Jordan Lee');
    expect(within(panel).getByText('Loading vehicles…')).toBeInTheDocument();
    resolve({ customer: JORDAN, vehicles: [COROLLA] });
    expect(await within(panel).findByRole('row', { name: /8ABC123/ })).toBeInTheDocument();
  });

  it("shows the server's message when the vehicles cannot be loaded", async () => {
    api.getCustomer.mockRejectedValue(new Error('Customer not found'));
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));

    const panel = await details('Jordan Lee');
    expect(await within(panel).findByRole('alert')).toHaveTextContent('Customer not found');
  });

  it('closes the details', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));
    const panel = await details('Jordan Lee');

    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('region', { name: 'Customer: Jordan Lee' })).not.toBeInTheDocument();
  });

  it('replaces the details when another customer is viewed', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));
    await details('Jordan Lee');

    fireEvent.click(screen.getByRole('button', { name: 'View Sam Patel' }));

    await details('Sam Patel');
    expect(screen.queryByRole('region', { name: 'Customer: Jordan Lee' })).not.toBeInTheDocument();
  });

  it('shows the updated contact details after the customer is edited', async () => {
    api.updateCustomer.mockResolvedValue({ ...JORDAN, phone: '510-555-0177' });
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'View Jordan Lee' }));
    const panel = await details('Jordan Lee');

    fireEvent.click(screen.getByRole('button', { name: 'Edit Jordan Lee' }));
    const form = await screen.findByRole('form', { name: 'Edit Jordan Lee' });
    fireEvent.change(within(form).getByLabelText('Phone (optional)'), {
      target: { value: '510-555-0177' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(panel).toHaveTextContent('510-555-0177'));
  });

  it('closes the details when that customer is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.deleteCustomer.mockResolvedValue(undefined);
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'View Sam Patel' }));
    await details('Sam Patel');

    fireEvent.click(screen.getByRole('button', { name: 'Delete Sam Patel' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Customer: Sam Patel' })).not.toBeInTheDocument(),
    );
  });
});
