import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';

const EMPTY = { name: '', position: '', email: '', temporaryPassword: '' };

// Creates a mechanic login account. The temporary password is stored by the server only as a
// bcrypt hash (PRD US-07).
export default function MechanicForm({ onCreated, onCancel }) {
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
    try {
      onCreated(await api.createMechanic(fields));
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>New mechanic</h3>
      {error && <p role="alert">{error}</p>}

      <label htmlFor={`${id}-name`}>Name</label>
      <input id={`${id}-name`} required value={fields.name} onChange={update('name')} />

      <label htmlFor={`${id}-position`}>Position</label>
      <input id={`${id}-position`} required value={fields.position} onChange={update('position')} />

      <label htmlFor={`${id}-email`}>Email</label>
      <input
        id={`${id}-email`}
        type="email"
        required
        value={fields.email}
        onChange={update('email')}
      />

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
          Save mechanic
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
