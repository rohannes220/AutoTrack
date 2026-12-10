import { useEffect, useState } from 'react';
import { api, getCurrentMechanicId } from '../services/apiClient.js';
import { REPAIR_STATUSES, formatDate, vehicleLabel } from '../utils/format.js';
import RepairForm from './RepairForm.jsx';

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

// Repairs tab: count cards, a status filter, and a table where mechanics assign repairs to
// themselves and move them through Pending → In Progress → Completed (final).
export default function RepairsTab() {
  const [repairs, setRepairs] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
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

  function handleCreated(repair) {
    setRepairs((list) => [...list, repair]);
    setFormOpen(false);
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

      <button type="button" aria-expanded={formOpen} onClick={() => setFormOpen((open) => !open)}>
        + New repair
      </button>
      {formOpen && <RepairForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />}

      {actionError && <p role="alert">{actionError}</p>}

      {repairs.length === 0 && <p>No repairs yet.</p>}
      {repairs.length > 0 && visible.length === 0 && <p>No repairs match this filter.</p>}
      {visible.length > 0 && (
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
                  <td>{repair.repairNumber}</td>
                  <td>{vehicleLabel(repair.vehicle)}</td>
                  <td>{repair.customer?.name}</td>
                  <td>{repair.category}</td>
                  <td>{formatDate(repair.expectedCompletionDate)}</td>
                  <td>{repair.mechanic ? repair.mechanic.name : 'Unassigned'}</td>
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
                      repair.status
                    )}
                  </td>
                  <td>
                    {locked && 'Locked'}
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
