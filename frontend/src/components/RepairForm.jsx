import { useEffect, useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { REPAIR_CATEGORIES, vehicleLabel } from '../utils/format.js';

// Today's local date as YYYY-MM-DD, the value format of <input type="date">.
function today() {
  return new Date().toLocaleDateString('en-CA');
}

const EMPTY = {
  vehicle: '',
  category: REPAIR_CATEGORIES[0],
  description: '',
  estimatedCost: '',
  dateReceived: today(),
  expectedCompletionDate: '',
  mechanic: '',
  notes: '',
};

// Builds the POST body. Mechanic and notes are optional and omitted when empty;
// the server validates everything else.
function toPayload(fields) {
  const payload = {
    vehicle: fields.vehicle,
    category: fields.category,
    description: fields.description.trim(),
    estimatedCost: fields.estimatedCost === '' ? undefined : Number(fields.estimatedCost),
    dateReceived: fields.dateReceived,
    expectedCompletionDate: fields.expectedCompletionDate,
  };
  if (fields.mechanic) payload.mechanic = fields.mechanic;
  if (fields.notes.trim()) payload.notes = fields.notes.trim();
  return payload;
}

export default function RepairForm({ onCreated, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState(EMPTY);
  const [vehicles, setVehicles] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.listVehicles(), api.listMechanics()])
      .then(([vehicleList, mechanicList]) => {
        if (cancelled) return;
        setVehicles(vehicleList);
        setMechanics(mechanicList);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const repair = await api.createRepair(toPayload(fields));
      onCreated(repair);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>New repair</h3>
      {error && <p role="alert">{error}</p>}

      <label htmlFor={`${id}-vehicle`}>Vehicle</label>
      <select id={`${id}-vehicle`} required value={fields.vehicle} onChange={update('vehicle')}>
        <option value="">Choose a vehicle</option>
        {vehicles.map((vehicle) => (
          <option key={vehicle.id} value={vehicle.id}>
            {vehicleLabel(vehicle)}
          </option>
        ))}
      </select>

      <label htmlFor={`${id}-category`}>Category</label>
      <select id={`${id}-category`} value={fields.category} onChange={update('category')}>
        {REPAIR_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>

      <label htmlFor={`${id}-description`}>Description</label>
      <input
        id={`${id}-description`}
        required
        value={fields.description}
        onChange={update('description')}
      />

      <label htmlFor={`${id}-cost`}>Estimated cost ($)</label>
      <input
        id={`${id}-cost`}
        type="number"
        min="0"
        step="0.01"
        required
        value={fields.estimatedCost}
        onChange={update('estimatedCost')}
      />

      <label htmlFor={`${id}-received`}>Date received</label>
      <input
        id={`${id}-received`}
        type="date"
        required
        value={fields.dateReceived}
        onChange={update('dateReceived')}
      />

      <label htmlFor={`${id}-expected`}>Expected completion</label>
      <input
        id={`${id}-expected`}
        type="date"
        required
        min={fields.dateReceived}
        value={fields.expectedCompletionDate}
        onChange={update('expectedCompletionDate')}
      />

      <label htmlFor={`${id}-mechanic`}>Mechanic (optional)</label>
      <select id={`${id}-mechanic`} value={fields.mechanic} onChange={update('mechanic')}>
        <option value="">Unassigned</option>
        {mechanics.map((mechanic) => (
          <option key={mechanic.id} value={mechanic.id}>
            {mechanic.name} ({mechanic.position})
          </option>
        ))}
      </select>

      <label htmlFor={`${id}-notes`}>Notes (optional)</label>
      <textarea id={`${id}-notes`} value={fields.notes} onChange={update('notes')} />

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          Create repair
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
