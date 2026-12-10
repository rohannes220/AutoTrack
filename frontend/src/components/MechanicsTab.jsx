import { useEffect, useId, useState } from 'react';
import { api } from '../services/apiClient.js';

function activeLabel(count) {
  return `${count} active ${count === 1 ? 'repair' : 'repairs'}`;
}

// Mechanics tab: a card per mechanic with their position and active (Pending or In Progress)
// repair count.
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
      {mechanics.map((mechanic) => {
        const headingId = `${id}-${mechanic.id}`;
        return (
          <li key={mechanic.id}>
            <article aria-labelledby={headingId} className="mechanic-card">
              <h3 id={headingId}>{mechanic.name}</h3>
              <p>{mechanic.position}</p>
              <p>{activeLabel(mechanic.activeRepairs)}</p>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
