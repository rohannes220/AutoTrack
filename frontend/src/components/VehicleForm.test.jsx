import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import VehicleForm from './VehicleForm.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { createVehicle: vi.fn() },
}));

const CUSTOMERS = [{ id: 'c1', name: 'Jordan Lee' }];
const COLORS = [
  'Black',
  'White',
  'Gray',
  'Silver',
  'Blue',
  'Red',
  'Green',
  'Yellow',
  'Orange',
  'Brown',
  'Tan',
  'Beige',
  'Gold',
  'Purple',
];

function renderForm() {
  const onCreated = vi.fn();
  render(<VehicleForm customers={CUSTOMERS} onCreated={onCreated} onCancel={vi.fn()} />);
  return { form: screen.getByRole('form', { name: 'New vehicle' }), onCreated };
}

function fill(form, overrides = {}) {
  const values = {
    Make: 'Honda',
    Model: 'Civic',
    Year: '2020',
    Color: 'Blue',
    State: 'NY',
    'License plate': '7xyz42',
    Owner: 'c1',
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  }
}

afterEach(() => vi.clearAllMocks());

describe('VehicleForm', () => {
  it('limits the year input to 2000 through 2026', () => {
    const { form } = renderForm();
    const year = within(form).getByLabelText('Year');

    expect(year).toHaveAttribute('type', 'number');
    expect(year).toHaveAttribute('min', '2000');
    expect(year).toHaveAttribute('max', '2026');
  });

  it('offers the fixed color list in a labelled select', () => {
    const { form } = renderForm();
    const color = within(form).getByLabelText('Color');

    expect(color.tagName).toBe('SELECT');
    expect(color).toBeRequired();
    const options = within(color)
      .getAllByRole('option')
      .map((option) => option.value);
    expect(options).toEqual(['', ...COLORS]);
    expect(within(color).queryByRole('option', { name: 'Sparkly' })).not.toBeInTheDocument();
    expect(within(color).queryByRole('option', { name: 'Other' })).not.toBeInTheDocument();
  });

  it('starts with no color chosen', () => {
    const { form } = renderForm();

    expect(within(form).getByLabelText('Color')).toHaveValue('');
  });

  it.each([2000, 2026])('submits model year %i with the chosen color', async (year) => {
    const { form, onCreated } = renderForm();
    api.createVehicle.mockResolvedValue({ id: 'v1' });
    fill(form, { Year: String(year) });

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() =>
      expect(api.createVehicle).toHaveBeenCalledWith(
        expect.objectContaining({ year, color: 'Blue' }),
      ),
    );
    expect(onCreated).toHaveBeenCalledWith({ id: 'v1' });
  });

  it.each([
    ['1999', 'year must be between 2000 and 2026'],
    ['2027', 'year must be between 2000 and 2026'],
    ['-5', 'year must be between 2000 and 2026'],
  ])("shows the server's message when year %s is rejected", async (year, message) => {
    const { form, onCreated } = renderForm();
    api.createVehicle.mockRejectedValue(new Error(message));
    fill(form, { Year: year });

    // Submit the form directly so the browser's min/max check doesn't stop the request.
    fireEvent.submit(form);

    expect(await within(form).findByRole('alert')).toHaveTextContent(message);
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("shows the server's color message when a save is rejected", async () => {
    const message =
      'color must be one of: Black, White, Gray, Silver, Blue, Red, Green, Yellow, Orange, ' +
      'Brown, Tan, Beige, Gold, Purple';
    const { form } = renderForm();
    api.createVehicle.mockRejectedValue(new Error(message));
    fill(form);

    fireEvent.submit(form);

    expect(await within(form).findByRole('alert')).toHaveTextContent(message);
    expect(within(form).getByRole('button', { name: 'Save vehicle' })).toBeEnabled();
  });
});
