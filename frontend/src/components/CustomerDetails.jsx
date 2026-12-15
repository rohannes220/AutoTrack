import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';

// A customer's contact details and the vehicles they own (PRD US-03, issue #24).
// Contact details come from the row the mechanic clicked, so edits show up straight away;
// the vehicles are loaded from GET /api/customers/:customerId.
export default function CustomerDetails({ customer, onClose }) {
  const [vehicles, setVehicles] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getCustomer(customer.id)
      .then((result) => !cancelled && setVehicles(result.vehicles))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [customer.id]);

  let body;
  if (error) {
    body = <p role="alert">{error}</p>;
  } else if (vehicles === null) {
    body = <p>Loading vehicles…</p>;
  } else if (vehicles.length === 0) {
    body = <p>No vehicles on file.</p>;
  } else {
    body = (
      <div className="table-card">
        <table>
          <caption>Vehicles owned by {customer.name}</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Make</th>
              <th scope="col">Model</th>
              <th scope="col">Color</th>
              <th scope="col">State</th>
              <th scope="col">License plate</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((vehicle) => (
              <tr key={vehicle.id}>
                <td>{vehicle.year}</td>
                <td>{vehicle.make}</td>
                <td>{vehicle.model}</td>
                <td>{vehicle.color}</td>
                <td>{vehicle.state}</td>
                <td>{vehicle.licensePlate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="customer-details" aria-label={`Customer: ${customer.name}`}>
      <div className="page-heading">
        <h3>{customer.name}</h3>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <dl className="details-list">
        <dt>Email</dt>
        <dd>{customer.email}</dd>
        <dt>Phone</dt>
        <dd>{customer.phone || '—'}</dd>
      </dl>
      <h4>Vehicles</h4>
      {body}
    </section>
  );
}
