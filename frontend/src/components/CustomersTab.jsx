import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';
import CustomerForm from './CustomerForm.jsx';

// Customers tab: every customer's contact details, plus an Add customer form.
export default function CustomersTab() {
  const [customers, setCustomers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listCustomers()
      .then((list) => !cancelled && setCustomers(list))
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  function handleCreated(customer) {
    setCustomers((list) => [...list, customer]);
    setFormOpen(false);
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (customers === null) {
    return <p>Loading customers…</p>;
  }

  return (
    <div className="customers-tab">
      <button type="button" aria-expanded={formOpen} onClick={() => setFormOpen((open) => !open)}>
        Add customer
      </button>
      {formOpen && <CustomerForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />}

      {customers.length === 0 ? (
        <p>No customers yet.</p>
      ) : (
        <table>
          <caption>Customers</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Phone</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id}>
                <td>{customer.name}</td>
                <td>{customer.email}</td>
                <td>{customer.phone}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
