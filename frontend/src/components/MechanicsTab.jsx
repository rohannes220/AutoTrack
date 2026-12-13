import { useEffect, useId, useState } from 'react';
import { api } from '../services/apiClient.js';
import { formatDate, vehicleLabel } from '../utils/format.js';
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
            <td>{repair.repairNumber}</td>
            <td>{vehicleLabel(repair.vehicle)}</td>
            <td>{repair.customer?.name}</td>
            <td>{formatDate(repair.expectedCompletionDate)}</td>
            <td>
              <StatusBadge status={repair.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MechanicCard({ mechanic, headingId }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ repairs: null, error: '' });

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
      <p>{mechanic.position}</p>
      <p>{activeLabel(mechanic.activeRepairs)}</p>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`View repairs for ${mechanic.name}`}
        onClick={toggle}
      >
        {open ? 'Hide repairs' : 'View repairs'}
      </button>
      {open && <AssignedRepairs mechanic={mechanic} state={state} />}
    </article>
  );
}

// Mechanics tab: a card per mechanic with their position, active (Pending or In Progress)
// repair count, and the repairs assigned to them.
export default function MechanicsTab() {
  const id = useId();
  const [mechanics, setMechanics] = useState(null);
  const [loadError, setLoadError] = useState('');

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

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (mechanics === null) {
    return <p>Loading mechanics…</p>;
  }
  if (mechanics.length === 0) {
    return <p>No mechanics yet.</p>;
  }

  return (
    <ul aria-label="Mechanics" className="mechanic-cards">
      {mechanics.map((mechanic) => (
        <li key={mechanic.id}>
          <MechanicCard mechanic={mechanic} headingId={`${id}-${mechanic.id}`} />
        </li>
      ))}
    </ul>
  );
}
