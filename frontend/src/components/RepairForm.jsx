import { useEffect, useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { REPAIR_CATEGORIES, REPAIR_STATUSES, formatDate, vehicleLabel } from '../utils/format.js';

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

// The edit form starts from the repair's stored values; dates become YYYY-MM-DD.
function fieldsFrom(repair) {
  return {
    category: repair.category,
    description: repair.description ?? '',
    estimatedCost: repair.estimatedCost === undefined ? '' : String(repair.estimatedCost),
    dateReceived: formatDate(repair.dateReceived),
    expectedCompletionDate: formatDate(repair.expectedCompletionDate),
    mechanic: repair.mechanic?.id ?? '',
    notes: repair.notes ?? '',
    status: repair.status,
  };
}

// Builds the PATCH body: only fields that differ from the stored repair. Unassigned is sent as
// mechanic: null, and a cleared note as '', which is what the API accepts for each.
function changedFields(fields, repair) {
  const changes = {};
  const description = fields.description.trim();
  const notes = fields.notes.trim();
  const cost = fields.estimatedCost === '' ? undefined : Number(fields.estimatedCost);
  const mechanic = fields.mechanic || null;

  if (fields.category !== repair.category) changes.category = fields.category;
  if (description !== repair.description) changes.description = description;
  if (cost !== repair.estimatedCost) changes.estimatedCost = cost;
  for (const name of ['dateReceived', 'expectedCompletionDate']) {
    if (fields[name] !== formatDate(repair[name])) changes[name] = fields[name];
  }
  if (notes !== (repair.notes ?? '')) changes.notes = notes;
  if (mechanic !== (repair.mechanic?.id ?? null)) changes.mechanic = mechanic;
  if (fields.status !== repair.status) changes.status = fields.status;
  return changes;
}

// Form for creating a repair, or, given `repair`, for editing one. When editing, the vehicle is
// shown read-only (a repair's vehicle can't change) and the status can be set.
export default function RepairForm({ repair, onCreated, onSaved, onCancel }) {
  const id = useId();
  const editing = Boolean(repair);
  const [fields, setFields] = useState(() => (repair ? fieldsFrom(repair) : EMPTY));
  const [vehicles, setVehicles] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([editing ? [] : api.listVehicles(), api.listMechanics()])
      .then(([vehicleList, mechanicList]) => {
        if (cancelled) return;
        setVehicles(vehicleList);
        setMechanics(mechanicList);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [editing]);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const changes = editing ? changedFields(fields, repair) : null;
    if (changes && Object.keys(changes).length === 0) {
      onCancel();
      return;
    }
    // Completed is final, so ask first, as the status dropdown in the table does.
    if (
      changes?.status === 'Completed' &&
      !window.confirm(`Mark ${repair.repairNumber} as Completed? This cannot be undone.`)
    ) {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (changes) {
        onSaved(await api.updateRepair(repair.id, changes));
      } else {
        onCreated(await api.createRepair(toPayload(fields)));
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>
        {editing ? `Edit work order ${repair.repairNumber}` : 'New repair'}
      </h3>
      {error && <p role="alert">{error}</p>}

      <label htmlFor={`${id}-vehicle`}>Vehicle</label>
      {editing ? (
        <input id={`${id}-vehicle`} readOnly value={vehicleLabel(repair.vehicle)} />
      ) : (
        <select id={`${id}-vehicle`} required value={fields.vehicle} onChange={update('vehicle')}>
          <option value="">Choose a vehicle</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicleLabel(vehicle)}
            </option>
          ))}
        </select>
      )}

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

      {editing && (
        <>
          <label htmlFor={`${id}-status`}>Status</label>
          <select id={`${id}-status`} value={fields.status} onChange={update('status')}>
            {REPAIR_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </>
      )}

      <label htmlFor={`${id}-notes`}>Notes (optional)</label>
      <textarea id={`${id}-notes`} value={fields.notes} onChange={update('notes')} />

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {editing ? 'Save changes' : 'Create repair'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
