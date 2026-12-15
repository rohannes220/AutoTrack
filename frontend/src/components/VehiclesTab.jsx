import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';
import { vehicleLabel } from '../utils/format.js';
import VehicleForm from './VehicleForm.jsx';

// Vehicles tab: every registered vehicle with its owner, an Add vehicle form, and an Edit form
// (one at a time) that can also re-link a vehicle to another customer (PRD US-04).
export default function VehiclesTab() {
  const [vehicles, setVehicles] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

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

  function handleSaved(updated) {
    setVehicles((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    setEditing(null);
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
      {editing && (
        <VehicleForm
          key={editing.id}
          customers={customers}
          vehicle={editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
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
                <th scope="col">Actions</th>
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
                  <td className="row-actions">
                    <button
                      type="button"
                      aria-label={`Edit ${vehicleLabel(vehicle)}`}
                      onClick={() => setEditing(vehicle)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
