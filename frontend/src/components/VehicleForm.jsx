import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { US_STATE_CODES } from '../utils/usStates.js';
import { MAX_MODEL_YEAR, MIN_MODEL_YEAR, VEHICLE_COLORS } from '../utils/vehicleColors.js';

const EMPTY = { make: '', model: '', year: '', color: '', state: '', licensePlate: '', owner: '' };

// Form for registering a vehicle to an existing customer. The server normalizes and validates.
export default function VehicleForm({ customers, onCreated, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState(EMPTY);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const vehicle = await api.createVehicle({
        ...fields,
        year: fields.year === '' ? undefined : Number(fields.year),
      });
      onCreated(vehicle);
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
      <h3 id={`${id}-heading`}>New vehicle</h3>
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
