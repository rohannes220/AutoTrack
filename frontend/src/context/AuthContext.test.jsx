import { act, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/apiClient.js';
import { AuthProvider, useAuth } from './AuthContext.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { login: vi.fn() },
  setAuthToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}));

// The latest useAuth() value, captured after each render so tests can call login/logout.
const captured = { current: null };
function Probe() {
  const value = useAuth();
  useEffect(() => {
    captured.current = value;
  });
  return <p>{value.session ? `${value.session.role}:${value.session.name}` : 'signed out'}</p>;
}
const auth = {
  login: (...args) => captured.current.login(...args),
  logout: () => captured.current.logout(),
};

function renderProvider() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => {
  vi.clearAllMocks();
});

describe('AuthProvider', () => {
  it('starts signed out', () => {
    renderProvider();

    expect(screen.getByText('signed out')).toBeInTheDocument();
    expect(setAuthToken).toHaveBeenLastCalledWith(null);
  });

  it('logs a mechanic in, stores the session, and hands the token to the API client', async () => {
    api.login.mockResolvedValue({
      token: 'mech-token',
      mechanic: { id: 'm1', name: 'Alex Rivera' },
    });
    renderProvider();

    await act(() => auth.login('mechanic', 'alex@x.y', 'pw-12345'));

    expect(api.login).toHaveBeenCalledWith('mechanic', 'alex@x.y', 'pw-12345');
    expect(screen.getByText('mechanic:Alex Rivera')).toBeInTheDocument();
    expect(setAuthToken).toHaveBeenLastCalledWith('mech-token');
    expect(JSON.parse(sessionStorage.getItem('autotrack.session'))).toMatchObject({
      token: 'mech-token',
      role: 'mechanic',
    });
  });

  it('logs a customer in with the customer name', async () => {
    api.login.mockResolvedValue({
      token: 'cust-token',
      customer: { id: 'c1', name: 'Jordan Lee' },
    });
    renderProvider();

    await act(() => auth.login('customer', 'jordan@x.y', 'pw-12345'));

    expect(screen.getByText('customer:Jordan Lee')).toBeInTheDocument();
  });

  it('restores a saved session after a page reload', () => {
    sessionStorage.setItem(
      'autotrack.session',
      JSON.stringify({ token: 'saved', role: 'customer', id: 'c1', name: 'Jordan Lee' }),
    );

    renderProvider();

    expect(screen.getByText('customer:Jordan Lee')).toBeInTheDocument();
    expect(setAuthToken).toHaveBeenCalledWith('saved');
  });

  it('ignores a corrupt saved session', () => {
    sessionStorage.setItem('autotrack.session', '{not json');

    renderProvider();

    expect(screen.getByText('signed out')).toBeInTheDocument();
  });

  it('logs out and clears the stored session', async () => {
    api.login.mockResolvedValue({ token: 't', customer: { id: 'c1', name: 'Jordan Lee' } });
    renderProvider();
    await act(() => auth.login('customer', 'jordan@x.y', 'pw-12345'));

    act(() => auth.logout());

    expect(screen.getByText('signed out')).toBeInTheDocument();
    expect(sessionStorage.getItem('autotrack.session')).toBeNull();
    expect(setAuthToken).toHaveBeenLastCalledWith(null);
  });

  it('logs out when the API reports an expired token', async () => {
    api.login.mockResolvedValue({ token: 't', customer: { id: 'c1', name: 'Jordan Lee' } });
    renderProvider();
    await act(() => auth.login('customer', 'jordan@x.y', 'pw-12345'));
    const handler = setUnauthorizedHandler.mock.calls.at(-1)[0];

    act(() => handler());

    await waitFor(() => expect(screen.getByText('signed out')).toBeInTheDocument());
  });

  it('leaves the user signed out when login fails', async () => {
    api.login.mockRejectedValue(new Error('Invalid email or password'));
    renderProvider();

    await expect(act(() => auth.login('customer', 'x@y.z', 'bad-pass'))).rejects.toThrow(
      'Invalid email or password',
    );
    expect(screen.getByText('signed out')).toBeInTheDocument();
  });
});
