import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import VehicleForm from './VehicleForm.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { createVehicle: vi.fn(), updateVehicle: vi.fn() },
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

describe('VehicleForm in edit mode', () => {
  const VEHICLE = {
    id: 'v1',
    make: 'Toyota',
    model: 'Corolla',
    year: 2018,
    color: 'Blue',
    state: 'CA',
    licensePlate: '8ABC123',
    owner: 'c1',
  };
  const OWNERS = [...CUSTOMERS, { id: 'c2', name: 'Sam Patel' }];

  function renderEdit(vehicle = VEHICLE) {
    const onSaved = vi.fn();
    const onCancel = vi.fn();
    render(
      <VehicleForm customers={OWNERS} vehicle={vehicle} onSaved={onSaved} onCancel={onCancel} />,
    );
    return { form: screen.getByRole('form', { name: 'Edit vehicle' }), onSaved, onCancel };
  }

  it('is titled Edit vehicle and prefilled, with the same year limits and color list', () => {
    const { form } = renderEdit();

    expect(within(form).getByRole('heading', { name: 'Edit vehicle' })).toBeInTheDocument();
    expect(within(form).getByLabelText('Make')).toHaveValue('Toyota');
    expect(within(form).getByLabelText('Model')).toHaveValue('Corolla');
    expect(within(form).getByLabelText('Year')).toHaveValue(2018);
    expect(within(form).getByLabelText('Year')).toHaveAttribute('min', '2000');
    expect(within(form).getByLabelText('Year')).toHaveAttribute('max', '2026');
    expect(within(form).getByLabelText('Color')).toHaveValue('Blue');
    const colors = within(within(form).getByLabelText('Color'))
      .getAllByRole('option')
      .map((option) => option.value);
    expect(colors).toEqual(['', ...COLORS]);
    expect(within(form).getByLabelText('State')).toHaveValue('CA');
    expect(within(form).getByLabelText('License plate')).toHaveValue('8ABC123');
    expect(within(form).getByLabelText('Owner')).toHaveValue('c1');
  });

  it('matches a stored color to the list regardless of case', () => {
    const { form } = renderEdit({ ...VEHICLE, color: 'blue' });

    expect(within(form).getByLabelText('Color')).toHaveValue('Blue');
  });

  it('sends only the changed fields with updateVehicle and reports the saved vehicle', async () => {
    const { form, onSaved } = renderEdit();
    const saved = { ...VEHICLE, model: 'Corolla Cross', licensePlate: 'NEW123', owner: 'c2' };
    api.updateVehicle.mockResolvedValue(saved);
    fireEvent.change(within(form).getByLabelText('Model'), {
      target: { value: ' Corolla Cross ' },
    });
    fireEvent.change(within(form).getByLabelText('License plate'), {
      target: { value: 'new123' },
    });
    fireEvent.change(within(form).getByLabelText('Owner'), { target: { value: 'c2' } });

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() =>
      expect(api.updateVehicle).toHaveBeenCalledWith('v1', {
        model: 'Corolla Cross',
        licensePlate: 'new123',
        owner: 'c2',
      }),
    );
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(api.createVehicle).not.toHaveBeenCalled();
  });

  it('does not send a plate that differs only in case or spaces', async () => {
    const { form, onCancel } = renderEdit();
    fireEvent.change(within(form).getByLabelText('License plate'), {
      target: { value: ' 8abc123 ' },
    });

    fireEvent.click(within(form).getByRole('button', { name: 'Save vehicle' }));

    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect(api.updateVehicle).not.toHaveBeenCalled();
  });

  it("shows the server's message when the update is rejected", async () => {
    const { form, onSaved } = renderEdit();
    api.updateVehicle.mockRejectedValue(new Error('year must be between 2000 and 2026'));
    fireEvent.change(within(form).getByLabelText('Year'), { target: { value: '2027' } });

    fireEvent.submit(form);

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'year must be between 2000 and 2026',
    );
    expect(api.updateVehicle).toHaveBeenCalledWith('v1', { year: 2027 });
    expect(onSaved).not.toHaveBeenCalled();
    expect(within(form).getByRole('button', { name: 'Save vehicle' })).toBeEnabled();
  });
});
