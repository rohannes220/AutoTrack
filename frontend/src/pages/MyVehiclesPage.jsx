import { useId } from 'react';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCost, formatDate, vehicleLabel } from '../utils/format.js';

function VehicleCard({ vehicle, repairs, onOpenRepair }) {
  const id = useId();
  return (
    <section className="vehicle-card" aria-labelledby={`${id}-name`}>
      <h3 id={`${id}-name`}>{vehicleLabel(vehicle)}</h3>
      {repairs.length === 0 ? (
        <p>No repairs on record for this vehicle.</p>
      ) : (
        <div className="table-card">
          <table>
            <caption className="visually-hidden">Repairs for {vehicleLabel(vehicle)}</caption>
            <thead>
              <tr>
                <th scope="col">Repair</th>
                <th scope="col">Work</th>
                <th scope="col">Status</th>
                <th scope="col">Estimate</th>
                <th scope="col">Expected completion</th>
                <th scope="col">
                  <span className="visually-hidden">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {repairs.map((repair) => (
                <tr key={repair.id}>
                  <td className="nowrap">{repair.repairNumber}</td>
                  <td>{repair.description}</td>
                  <td>
                    <StatusBadge status={repair.status} />
                  </td>
                  <td>{formatCost(repair.estimatedCost)}</td>
                  <td className="nowrap">{formatDate(repair.expectedCompletionDate)}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`View details for ${repair.repairNumber}`}
                      onClick={() => onOpenRepair(repair.id)}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// Every vehicle the customer owns, each with its repairs (newest work order last).
export default function MyVehiclesPage({ vehicles, repairs, onOpenRepair, onRefresh }) {
  const repairsFor = (vehicle) => repairs.filter((repair) => repair.vehicle?.id === vehicle.id);

  return (
    <section className="customer-portal" aria-labelledby="my-vehicles-heading">
      <div className="page-heading">
        <h2 id="my-vehicles-heading">My vehicles</h2>
        <button type="button" onClick={onRefresh}>
          Refresh
        </button>
      </div>
      {vehicles.length === 0 ? (
        <p>You have no vehicles on file yet. The shop adds them when you bring a vehicle in.</p>
      ) : (
        vehicles.map((vehicle) => (
          <VehicleCard
            key={vehicle.id}
            vehicle={vehicle}
            repairs={repairsFor(vehicle)}
            onOpenRepair={onOpenRepair}
          />
        ))
      )}
    </section>
  );
}
