import { useId, useState } from 'react';
import { api } from '../services/apiClient.js';

// Edits a mechanic's name, position and email. The mechanics list never includes email, so the
// email field starts empty and is sent only when a new one is typed. Only changed fields are
// sent; saving with no changes just closes the form.
export default function MechanicEditForm({ mechanic, onSaved, onCancel }) {
  const id = useId();
  const [fields, setFields] = useState({
    name: mechanic.name ?? '',
    position: mechanic.position ?? '',
    email: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(name) {
    return (event) => setFields((current) => ({ ...current, [name]: event.target.value }));
  }

  function changes() {
    const result = {};
    for (const field of ['name', 'position']) {
      const value = fields[field].trim();
      if (value !== (mechanic[field] ?? '')) result[field] = value;
    }
    const email = fields.email.trim();
    if (email) result.email = email;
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
      onSaved(await api.updateMechanic(mechanic.id, payload));
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form aria-labelledby={`${id}-heading`} onSubmit={handleSubmit} className="entity-form">
      <h3 id={`${id}-heading`}>Edit {mechanic.name}</h3>
      {error && <p role="alert">{error}</p>}

      <label htmlFor={`${id}-name`}>Name</label>
      <input id={`${id}-name`} required value={fields.name} onChange={update('name')} />

      <label htmlFor={`${id}-position`}>Position</label>
      <input id={`${id}-position`} required value={fields.position} onChange={update('position')} />

      <label htmlFor={`${id}-email`}>New email (optional)</label>
      <input
        id={`${id}-email`}
        type="email"
        autoComplete="off"
        value={fields.email}
        onChange={update('email')}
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
