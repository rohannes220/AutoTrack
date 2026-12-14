import { useEffect, useId, useState } from 'react';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../services/apiClient.js';
import { formatCost, formatDate, vehicleLabel } from '../utils/format.js';

function Detail({ label, children }) {
  const id = useId();
  return (
    <>
      <dt id={id}>{label}</dt>
      <dd aria-labelledby={id}>{children}</dd>
    </>
  );
}

// One repair, fetched fresh so the customer sees the latest status.
export default function RepairDetailsPage({ repairId, onBack }) {
  const [repair, setRepair] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getMyRepair(repairId)
      .then((result) => !cancelled && setRepair(result))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [repairId]);

  const back = (
    <button type="button" onClick={onBack}>
      Back to my vehicles
    </button>
  );

  if (error) {
    return (
      <section className="repair-details">
        <p role="alert">{error}</p>
        {back}
      </section>
    );
  }
  if (repair === null) {
    return <p>Loading repair…</p>;
  }

  return (
    <section className="repair-details" aria-labelledby="repair-heading">
      {back}
      <h2 id="repair-heading">Repair {repair.repairNumber}</h2>
      <dl className="details-list">
        <Detail label="Status">
          <StatusBadge status={repair.status} />
        </Detail>
        <Detail label="Vehicle">{vehicleLabel(repair.vehicle)}</Detail>
        <Detail label="Category">{repair.category}</Detail>
        <Detail label="Description">{repair.description}</Detail>
        <Detail label="Estimated cost">{formatCost(repair.estimatedCost)}</Detail>
        <Detail label="Date received">{formatDate(repair.dateReceived)}</Detail>
        <Detail label="Expected completion">{formatDate(repair.expectedCompletionDate)}</Detail>
        <Detail label="Mechanic">{repair.mechanic ? repair.mechanic.name : 'Unassigned'}</Detail>
      </dl>
    </section>
  );
}
