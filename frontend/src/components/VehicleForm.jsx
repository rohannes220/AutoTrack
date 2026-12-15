import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { US_STATE_CODES } from '../utils/usStates.js';
import { MAX_MODEL_YEAR, MIN_MODEL_YEAR, VEHICLE_COLORS } from '../utils/vehicleColors.js';

const EMPTY = { make: '', model: '', year: '', color: '', state: '', licensePlate: '', owner: '' };

// The list's spelling of a stored color, so the select shows it even if the case differs.
function listColor(color) {
  const wanted = String(color ?? '').toLowerCase();
  return VEHICLE_COLORS.find((name) => name.toLowerCase() === wanted) ?? '';
}

function initialFields(vehicle) {
  if (!vehicle) return EMPTY;
  return {
    make: vehicle.make ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year === undefined ? '' : String(vehicle.year),
    color: listColor(vehicle.color),
    state: vehicle.state ?? '',
    licensePlate: vehicle.licensePlate ?? '',
    owner: vehicle.owner ?? '',
  };
}

const toYear = (value) => (value === '' ? undefined : Number(value));

// The fields that differ from the stored vehicle. Text is compared trimmed, and the plate
// ignoring case, because the server normalizes both.
function changedFields(fields, vehicle) {
  const result = {};
  for (const name of ['make', 'model']) {
    const value = fields[name].trim();
    if (value !== vehicle[name]) result[name] = value;
  }
  const year = toYear(fields.year);
  if (year !== vehicle.year) result.year = year;
  for (const name of ['color', 'state', 'owner']) {
    if (fields[name] !== vehicle[name]) result[name] = fields[name];
  }
  const plate = fields.licensePlate.trim();
  if (plate.toUpperCase() !== String(vehicle.licensePlate ?? '').toUpperCase()) {
    result.licensePlate = plate;
  }
  return result;
}

// Form for registering a vehicle to an existing customer, or, given `vehicle`, for editing one
// (including re-linking it to another owner). The server normalizes and validates.
export default function VehicleForm({ customers, vehicle, onCreated, onSaved, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState(() => initialFields(vehicle));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  async function save() {
    if (!vehicle) {
      onCreated(await api.createVehicle({ ...fields, year: toYear(fields.year) }));
      return;
    }
    const changes = changedFields(fields, vehicle);
    if (Object.keys(changes).length === 0) {
      onCancel();
      return;
    }
    onSaved(await api.updateVehicle(vehicle.id, changes));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await save();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  const text = (name, label, props = {}) => (
    <>
      <label htmlFor={`${id}-${name}`}>{label}</label>
      <input
        id={`${id}-${name}`}
        required
        value={fields[name]}
        onChange={update(name)}
        {...props}
      />
    </>
  );

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>{vehicle ? 'Edit vehicle' : 'New vehicle'}</h3>
      {error && <p role="alert">{error}</p>}

      {text('make', 'Make')}
      {text('model', 'Model')}
      {text('year', 'Year', { type: 'number', min: MIN_MODEL_YEAR, max: MAX_MODEL_YEAR, step: 1 })}

      <label htmlFor={`${id}-color`}>Color</label>
      <select id={`${id}-color`} required value={fields.color} onChange={update('color')}>
        <option value="">Choose a color</option>
        {VEHICLE_COLORS.map((color) => (
          <option key={color} value={color}>
            {color}
          </option>
        ))}
      </select>

      <label htmlFor={`${id}-state`}>State</label>
      <select id={`${id}-state`} required value={fields.state} onChange={update('state')}>
        <option value="">Choose a state</option>
        {US_STATE_CODES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>

      {text('licensePlate', 'License plate')}

      <label htmlFor={`${id}-owner`}>Owner</label>
      <select id={`${id}-owner`} required value={fields.owner} onChange={update('owner')}>
        <option value="">Choose an owner</option>
        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.name}
          </option>
        ))}
      </select>

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          Save vehicle
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
