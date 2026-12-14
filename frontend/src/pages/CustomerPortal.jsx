import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';
import MyVehiclesPage from './MyVehiclesPage.jsx';
import RepairDetailsPage from './RepairDetailsPage.jsx';

// The customer's read-only area: My vehicles, and the details of one repair.
// The API returns only this customer's records; nothing here can change them.
export default function CustomerPortal() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [openRepairId, setOpenRepairId] = useState(null);

  // Bumped to reload: on Refresh, Try again, and coming back from a repair.
  const [reloadKey, setReloadKey] = useState(0);
  const load = () => {
    setError('');
    setReloadKey((key) => key + 1);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.listMyVehicles(), api.listMyRepairs()])
      .then(([vehicles, repairs]) => !cancelled && setData({ vehicles, repairs }))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (openRepairId) {
    return (
      <RepairDetailsPage
        repairId={openRepairId}
        onBack={() => {
          setOpenRepairId(null);
          load();
        }}
      />
    );
  }

  if (error) {
    return (
      <section className="customer-portal">
        <p role="alert">Could not load your vehicles: {error}</p>
        <button type="button" onClick={load}>
          Try again
        </button>
      </section>
    );
  }
  if (data === null) {
    return <p>Loading your vehicles…</p>;
  }
  return (
    <MyVehiclesPage
      vehicles={data.vehicles}
      repairs={data.repairs}
      onOpenRepair={setOpenRepairId}
      onRefresh={load}
    />
  );
}
