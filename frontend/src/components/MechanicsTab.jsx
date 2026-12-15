import { useEffect, useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { formatDate, vehicleLabel } from '../utils/format.js';
import MechanicEditForm from './MechanicEditForm.jsx';
import MechanicForm from './MechanicForm.jsx';
import StatusBadge from './StatusBadge.jsx';

function activeLabel(count) {
  return `${count} active ${count === 1 ? 'repair' : 'repairs'}`;
}

// Every repair assigned to one mechanic, in all statuses (PRD US-07).
function AssignedRepairs({ mechanic, state }) {
  if (state.error) return <p role="alert">{state.error}</p>;
  if (!state.repairs) return <p>Loading repairs…</p>;
  if (state.repairs.length === 0) return <p>No repairs assigned.</p>;
  return (
    <div className="table-card">
      <table>
        <caption>Repairs assigned to {mechanic.name}</caption>
        <thead>
          <tr>
            <th scope="col">Repair #</th>
            <th scope="col">Vehicle</th>
            <th scope="col">Customer</th>
            <th scope="col">Expected</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {state.repairs.map((repair) => (
            <tr key={repair.id}>
              <td className="nowrap">{repair.repairNumber}</td>
              <td>{vehicleLabel(repair.vehicle)}</td>
              <td>{repair.customer?.name}</td>
              <td className="nowrap">{formatDate(repair.expectedCompletionDate)}</td>
              <td>
                <StatusBadge status={repair.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Asks before deleting: only Confirm calls the API, and Cancel changes nothing.
function DeleteConfirmation({ mechanic, busy, onConfirm, onCancel }) {
  const questionId = useId();
  return (
    <div role="alertdialog" aria-labelledby={questionId} className="confirm-delete">
      <p>
        <span id={questionId}>Delete mechanic {mechanic.name}?</span> This can&apos;t be undone.
      </p>
      <button type="button" className="btn-danger" disabled={busy} onClick={onConfirm}>
        Confirm
      </button>
      <button type="button" disabled={busy} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

function MechanicCard({ mechanic, headingId, onEdit, onDeleted }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ repairs: null, error: '' });
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function confirmDelete() {
    setDeleteError('');
    setDeleting(true);
    try {
      await api.deleteMechanic(mechanic.id);
      onDeleted(mechanic.id);
    } catch (err) {
      setDeleteError(err.message);
      setConfirming(false);
      setDeleting(false);
    }
  }

  // Loads fresh each time the list is opened, so status changes made elsewhere show up.
  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setState({ repairs: null, error: '' });
    try {
      const { repairs } = await api.listMechanicRepairs(mechanic.id);
      setState({ repairs, error: '' });
    } catch (err) {
      setState({ repairs: null, error: err.message });
    }
  }

  return (
    <article aria-labelledby={headingId} className="mechanic-card">
      <h3 id={headingId}>{mechanic.name}</h3>
      <p className="position">{mechanic.position}</p>
      <p className={mechanic.activeRepairs === 0 ? 'count-pill count-pill-zero' : 'count-pill'}>
        {activeLabel(mechanic.activeRepairs)}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`View repairs for ${mechanic.name}`}
        onClick={toggle}
      >
        {open ? 'Hide repairs' : 'View repairs'}
      </button>
      <button type="button" aria-label={`Edit ${mechanic.name}`} onClick={() => onEdit(mechanic)}>
        Edit
      </button>
      <button
        type="button"
        className="btn-danger"
        aria-label={`Delete ${mechanic.name}`}
        disabled={confirming}
        onClick={() => {
          setDeleteError('');
          setConfirming(true);
        }}
      >
        Delete
      </button>
      {confirming && (
        <DeleteConfirmation
          mechanic={mechanic}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setConfirming(false)}
        />
      )}
      {deleteError && <p role="alert">{deleteError}</p>}
      {open && <AssignedRepairs mechanic={mechanic} state={state} />}
    </article>
  );
}

// Mechanics tab: a card per mechanic with their position, active (Pending or In Progress)
// repair count, and the repairs assigned to them, plus an Add mechanic form (PRD US-07).
export default function MechanicsTab() {
  const id = useId();
  const [mechanics, setMechanics] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listMechanics()
      .then((list) => !cancelled && setMechanics(list))
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  function handleCreated(mechanic) {
    const { id: mechanicId, name, position } = mechanic;
    setMechanics((list) => [...list, { id: mechanicId, name, position, activeRepairs: 0 }]);
    setFormOpen(false);
  }

  // The response has no active repair count, so keep the one already shown.
  function handleSaved({ id: mechanicId, name, position }) {
    setMechanics((list) =>
      list.map((item) => (item.id === mechanicId ? { ...item, name, position } : item)),
    );
    setEditing(null);
  }

  function handleDeleted(mechanicId) {
    setMechanics((list) => list.filter((item) => item.id !== mechanicId));
    setEditing((current) => (current?.id === mechanicId ? null : current));
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (mechanics === null) {
    return <p>Loading mechanics…</p>;
  }

  return (
    <div className="mechanics-tab">
      <button
        type="button"
        className="btn-primary"
        aria-expanded={formOpen}
        onClick={() => setFormOpen((open) => !open)}
      >
        Add mechanic
      </button>
      {formOpen && <MechanicForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />}
      {editing && (
        <MechanicEditForm
          key={editing.id}
          mechanic={editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {mechanics.length === 0 ? (
        <p>No mechanics yet.</p>
      ) : (
        <ul aria-label="Mechanics" className="mechanic-cards">
          {mechanics.map((mechanic) => (
            <li key={mechanic.id}>
              <MechanicCard
                mechanic={mechanic}
                headingId={`${id}-${mechanic.id}`}
                onEdit={setEditing}
                onDeleted={handleDeleted}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
