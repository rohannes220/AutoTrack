import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';

const EMPTY = { name: '', email: '', phone: '', temporaryPassword: '' };

// Creates a customer record and login account. The mechanic sets a temporary password,
// which the server stores only as a bcrypt hash (PRD §12, resolved).
export default function CustomerForm({ onCreated, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState(EMPTY);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const { phone, ...rest } = fields;
    const payload = phone.trim() ? { ...rest, phone: phone.trim() } : rest;
    try {
      onCreated(await api.createCustomer(payload));
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>New customer</h3>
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

      <label htmlFor={`${id}-password`}>Temporary password</label>
      <input
        id={`${id}-password`}
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
        value={fields.temporaryPassword}
        onChange={update('temporaryPassword')}
      />

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          Save customer
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
