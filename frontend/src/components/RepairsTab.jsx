import { useEffect, useId, useState } from 'react';
import { api, getCurrentMechanicId } from '../services/apiClient.js';
import { REPAIR_STATUSES, formatDate, vehicleLabel } from '../utils/format.js';
import RepairForm from './RepairForm.jsx';
import StatusBadge from './StatusBadge.jsx';

const FILTERS = ['All', ...REPAIR_STATUSES];

function countCards(repairs) {
  return [
    { label: 'Unassigned', count: repairs.filter((repair) => !repair.mechanic).length },
    {
      label: 'In Progress',
      count: repairs.filter((repair) => repair.status === 'In Progress').length,
    },
    { label: 'Completed', count: repairs.filter((repair) => repair.status === 'Completed').length },
  ];
}

// Asks before deleting a work order: only Confirm calls the API, and Cancel changes nothing.
function DeleteConfirmation({ repair, busy, onConfirm, onCancel }) {
  const questionId = useId();
  return (
    <div role="alertdialog" aria-labelledby={questionId} className="confirm-delete">
      <p>
        <span id={questionId}>Delete work order {repair.repairNumber}?</span> This can&apos;t be
        undone.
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

// Repairs tab: count cards, a status filter, and a table where mechanics assign repairs to
// themselves, move them through Pending → In Progress → Completed (final), and edit any
// repair that isn't Completed (one edit form at a time).
export default function RepairsTab() {
  const [repairs, setRepairs] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [editing, setEditing] = useState(null);
  const mechanicId = getCurrentMechanicId();

  useEffect(() => {
    let cancelled = false;
    api
      .listRepairs()
      .then((list) => !cancelled && setRepairs(list))
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function updateRepair(repair, changes) {
    setActionError('');
    setBusyId(repair.id);
    try {
      const updated = await api.updateRepair(repair.id, changes);
      setRepairs((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleStatusChange(repair, status) {
    if (
      status === 'Completed' &&
      !window.confirm(`Mark ${repair.repairNumber} as Completed? This cannot be undone.`)
    ) {
      return;
    }
    updateRepair(repair, { status });
  }

  async function confirmDelete(repair) {
    setActionError('');
    setBusyId(repair.id);
    try {
      await api.deleteRepair(repair.id);
      setRepairs((list) => list.filter((item) => item.id !== repair.id));
      setEditing((current) => (current?.id === repair.id ? null : current));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setConfirmingId(null);
      setBusyId(null);
    }
  }

  function handleCreated(repair) {
    setRepairs((list) => [...list, repair]);
    setFormOpen(false);
  }

  function handleSaved(updated) {
    setRepairs((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    setEditing(null);
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (repairs === null) {
    return <p>Loading repairs…</p>;
  }

  const visible = filter === 'All' ? repairs : repairs.filter((repair) => repair.status === filter);

  return (
    <div className="repairs-tab">
      <div className="count-cards">
        {countCards(repairs).map(({ label, count }) => (
          <div key={label} role="group" aria-label={label} className="count-card">
            <span>{label}</span>
            <strong data-testid="count">{count}</strong>
          </div>
        ))}
      </div>

      <div role="group" aria-label="Filter by status" className="filters">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="btn-primary"
        aria-expanded={formOpen}
        onClick={() => setFormOpen((open) => !open)}
      >
        + New repair
      </button>
      {formOpen && <RepairForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />}
      {editing && (
        <RepairForm
          key={editing.id}
          repair={editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {actionError && <p role="alert">{actionError}</p>}

      {repairs.length === 0 && <p>No repairs yet.</p>}
      {repairs.length > 0 && visible.length === 0 && <p>No repairs match this filter.</p>}
      {visible.length > 0 && (
        <div className="table-card">
          <table>
            <caption>Repairs</caption>
            <thead>
              <tr>
                <th scope="col">Repair #</th>
                <th scope="col">Vehicle</th>
                <th scope="col">Customer</th>
                <th scope="col">Category</th>
                <th scope="col">Expected</th>
                <th scope="col">Mechanic</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((repair) => {
                const busy = busyId === repair.id;
                const locked = repair.status === 'Completed';
                return (
                  <tr key={repair.id}>
                    <td className="nowrap">{repair.repairNumber}</td>
                    <td>{vehicleLabel(repair.vehicle)}</td>
                    <td>{repair.customer?.name}</td>
                    <td>{repair.category}</td>
                    <td className="nowrap">{formatDate(repair.expectedCompletionDate)}</td>
                    <td className={repair.mechanic ? 'nowrap' : 'nowrap muted'}>
                      {repair.mechanic ? repair.mechanic.name : 'Unassigned'}
                    </td>
                    <td>
                      {repair.mechanic && !locked ? (
                        <select
                          aria-label={`Status for ${repair.repairNumber}`}
                          value={repair.status}
                          disabled={busy}
                          onChange={(event) => handleStatusChange(repair, event.target.value)}
                        >
                          {REPAIR_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge status={repair.status} />
                      )}
                    </td>
                    <td className="row-actions">
                      {locked && <span className="locked-badge">Locked</span>}
                      {!repair.mechanic && (
                        <button
                          type="button"
                          aria-label={`Assign ${repair.repairNumber} to me`}
                          disabled={busy || !mechanicId}
                          onClick={() => updateRepair(repair, { mechanic: mechanicId })}
                        >
                          Assign to me
                        </button>
                      )}
                      {!locked && (
                        <button
                          type="button"
                          aria-label={`Edit work order ${repair.repairNumber}`}
                          onClick={() => {
                            setActionError('');
                            setEditing(repair);
                          }}
                        >
                          Edit
                        </button>
                      )}
                      {!locked && (
                        <button
                          type="button"
                          className="btn-danger"
                          aria-label={`Delete ${repair.repairNumber}`}
                          disabled={busy || confirmingId === repair.id}
                          onClick={() => {
                            setActionError('');
                            setConfirmingId(repair.id);
                          }}
                        >
                          Delete
                        </button>
                      )}
                      {confirmingId === repair.id && (
                        <DeleteConfirmation
                          repair={repair}
                          busy={busy}
                          onConfirm={() => confirmDelete(repair)}
                          onCancel={() => setConfirmingId(null)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
