import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';
import VehicleForm from './VehicleForm.jsx';

// Vehicles tab: every registered vehicle with its owner, plus an Add vehicle form.
export default function VehiclesTab() {
  const [vehicles, setVehicles] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.listVehicles(), api.listCustomers()])
      .then(([vehicleList, customerList]) => {
        if (cancelled) return;
        setCustomers(customerList);
        setVehicles(vehicleList);
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  function handleCreated(vehicle) {
    setVehicles((list) => [...list, vehicle]);
    setFormOpen(false);
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (vehicles === null) {
    return <p>Loading vehicles…</p>;
  }

  const ownerNames = new Map(customers.map((customer) => [customer.id, customer.name]));

  return (
    <div className="vehicles-tab">
      <button
        type="button"
        className="btn-primary"
        aria-expanded={formOpen}
        onClick={() => setFormOpen((open) => !open)}
      >
        Add vehicle
      </button>
      {formOpen && (
        <VehicleForm
          customers={customers}
          onCreated={handleCreated}
          onCancel={() => setFormOpen(false)}
        />
      )}

      {vehicles.length === 0 ? (
        <p>No vehicles yet.</p>
      ) : (
        <div className="table-card">
          <table>
            <caption>Vehicles</caption>
            <thead>
              <tr>
                <th scope="col">Vehicle</th>
                <th scope="col">Color</th>
                <th scope="col">State</th>
                <th scope="col">License plate</th>
                <th scope="col">Owner</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle.id}>
                  <td>{`${vehicle.year} ${vehicle.make} ${vehicle.model}`}</td>
                  <td className="nowrap">
                    <span
                      className="color-dot"
                      data-color={String(vehicle.color).toLowerCase()}
                      aria-hidden="true"
                    />
                    {vehicle.color}
                  </td>
                  <td>{vehicle.state}</td>
                  <td>{vehicle.licensePlate}</td>
                  <td>{ownerNames.get(vehicle.owner) ?? 'Unknown customer'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
