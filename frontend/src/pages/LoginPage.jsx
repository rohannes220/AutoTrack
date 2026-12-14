import { useId, useState } from 'react';

const ROLES = [
  { value: 'customer', label: 'Customer' },
  { value: 'mechanic', label: 'Mechanic' },
];

// One login form for both roles. `onLogin(role, email, password)` resolves on success and
// rejects with the server's message on failure.
export default function LoginPage({ onLogin }) {
  const id = useId();
  const [role, setRole] = useState('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onLogin(role, email.trim(), password);
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
      setSubmitting(false);
    }
  }

  const heading = role === 'mechanic' ? 'Mechanic login' : 'Customer login';

  return (
    <section className="login-page" aria-labelledby={`${id}-heading`}>
      <form onSubmit={handleSubmit} className="entity-form login-form">
        <h2 id={`${id}-heading`}>{heading}</h2>

        <fieldset className="role-choice">
          <legend>I am a</legend>
          {ROLES.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name={`${id}-role`}
                value={option.value}
                checked={role === option.value}
                onChange={() => setRole(option.value)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>

        {error && <p role="alert">{error}</p>}

        <label htmlFor={`${id}-email`}>Email</label>
        <input
          id={`${id}-email`}
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor={`${id}-password`}>Password</label>
        <input
          id={`${id}-password`}
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <div className="form-actions">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </div>
      </form>
      {role === 'customer' && (
        <p className="hint">Customer accounts are created by the shop. Ask us if you need one.</p>
      )}
    </section>
  );
}
