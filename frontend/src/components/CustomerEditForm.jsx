import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';

// Edits a customer's name, email and phone, and can set a new temporary password.
// Only changed fields are sent; saving with no changes just closes the form.
export default function CustomerEditForm({ customer, onSaved, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState({
    name: customer.name ?? '',
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    temporaryPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  function changes() {
    const result = {};
    for (const field of ['name', 'email', 'phone']) {
      const value = fields[field].trim();
      if (value !== (customer[field] ?? '')) result[field] = value;
    }
    if (fields.temporaryPassword) result.temporaryPassword = fields.temporaryPassword;
    return result;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = changes();
    if (Object.keys(payload).length === 0) {
      onCancel();
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      onSaved(await api.updateCustomer(customer.id, payload));
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>Edit {customer.name}</h3>
      {error && <p role="alert">{error}</p>}

      <label htmlFor={`${id}-name`}>Name</label>
      <input id={`${id}-name`} required value={fields.name} onChange={update('name')} />

      <label htmlFor={`${id}-email`}>Email</label>
      <input
        id={`${id}-email`}
        type="email"
        required
        value={fields.email}
        onChange={update('email')}
      />

      <label htmlFor={`${id}-phone`}>Phone (optional)</label>
      <input id={`${id}-phone`} type="tel" value={fields.phone} onChange={update('phone')} />

      <label htmlFor={`${id}-password`}>New temporary password (optional)</label>
      <input
        id={`${id}-password`}
        type="password"
        minLength={8}
        autoComplete="new-password"
        value={fields.temporaryPassword}
        onChange={update('temporaryPassword')}
      />

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          Save changes
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
