import { useEffect, useState } from 'react';
import { api } from '../services/apiClient.js';
import CustomerDetails from './CustomerDetails.jsx';
import CustomerEditForm from './CustomerEditForm.jsx';
import CustomerForm from './CustomerForm.jsx';

// Customers tab: search, every customer's contact details with View, Edit and Delete, plus an
// Add customer form (PRD US-03). View shows the customer's vehicles (issue #24).
export default function CustomersTab() {
  const [customers, setCustomers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [search, setSearch] = useState('');
  const [searchedFor, setSearchedFor] = useState('');
  const [busyId, setBusyId] = useState(null);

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

  async function handleSearch(event) {
    event.preventDefault();
    setActionError('');
    try {
      const term = search.trim();
      setCustomers(await api.listCustomers(term));
      setSearchedFor(term);
    } catch (err) {
      setActionError(err.message);
    }
  }

  function handleCreated(customer) {
    setCustomers((list) => [...list, customer]);
    setFormOpen(false);
  }

  function handleSaved(updated) {
    setCustomers((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    setEditing(null);
    if (viewing?.id === updated.id) setViewing(updated);
  }

  async function handleDelete(customer) {
    if (!window.confirm(`Delete ${customer.name}? This cannot be undone.`)) return;
    setActionError('');
    setBusyId(customer.id);
    try {
      await api.deleteCustomer(customer.id);
      setCustomers((list) => list.filter((item) => item.id !== customer.id));
      if (editing?.id === customer.id) setEditing(null);
      if (viewing?.id === customer.id) setViewing(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }
  if (customers === null) {
    return <p>Loading customers…</p>;
  }

  return (
    <div className="customers-tab">
      <form role="search" className="filters" onSubmit={handleSearch}>
        <label htmlFor="customer-search">Search customers</label>
        <input
          id="customer-search"
          type="search"
          placeholder="Name, email or phone"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="submit">Search</button>
      </form>

      <button
        type="button"
        className="btn-primary"
        aria-expanded={formOpen}
        onClick={() => setFormOpen((open) => !open)}
      >
        Add customer
      </button>
      {formOpen && <CustomerForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />}
      {editing && (
        <CustomerEditForm
          key={editing.id}
          customer={editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}
      {viewing && (
        <CustomerDetails key={viewing.id} customer={viewing} onClose={() => setViewing(null)} />
      )}
      {actionError && <p role="alert">{actionError}</p>}

      {customers.length === 0 ? (
        <p>{searchedFor ? `No customers match "${searchedFor}".` : 'No customers yet.'}</p>
      ) : (
        <div className="table-card">
          <table>
            <caption>Customers</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td>{customer.name}</td>
                  <td>{customer.email}</td>
                  <td>{customer.phone}</td>
                  <td className="row-actions">
                    <button
                      type="button"
                      aria-label={`View ${customer.name}`}
                      aria-pressed={viewing?.id === customer.id}
                      onClick={() => setViewing(customer)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${customer.name}`}
                      onClick={() => setEditing(customer)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      aria-label={`Delete ${customer.name}`}
                      disabled={busyId === customer.id}
                      onClick={() => handleDelete(customer)}
                    >
                      Delete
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
