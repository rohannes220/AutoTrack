import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  api,
  apiRequest,
  getCurrentMechanicId,
  setAuthToken,
  setUnauthorizedHandler,
} from './apiClient.js';

function fakeToken(payload) {
  const encode = (value) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const SESSION_TOKEN = fakeToken({ sub: 'aaaaaaaaaaaaaaaaaaaaaaaa', role: 'mechanic' });

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) };
}

let fetchMock;

beforeEach(() => {
  vi.stubEnv('VITE_MECHANIC_TOKEN', '');
  fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  setAuthToken(null);
  setUnauthorizedHandler(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('session token', () => {
  it('sends the logged-in token in the Authorization header', async () => {
    setAuthToken(SESSION_TOKEN);

    await apiRequest('/api/me/vehicles');

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${SESSION_TOKEN}`);
    expect(getCurrentMechanicId()).toBe('aaaaaaaaaaaaaaaaaaaaaaaa');
  });

  it('prefers the session token over the development env token', async () => {
    vi.stubEnv('VITE_MECHANIC_TOKEN', 'env-token');
    setAuthToken(SESSION_TOKEN);

    await apiRequest('/api/repairs');

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${SESSION_TOKEN}`);
  });

  it('sends no Authorization header when logged out', async () => {
    await apiRequest('/api/health');

    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('calls the unauthorized handler when an authenticated request gets a 401', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    setAuthToken(SESSION_TOKEN);
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { message: 'Invalid or expired token' } }),
    );

    await expect(apiRequest('/api/repairs')).rejects.toThrow('Invalid or expired token');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not call the unauthorized handler for a failed login', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { message: 'Invalid email or password' } }),
    );

    await expect(api.login('customer', 'a@b.co', 'wrong-pass')).rejects.toThrow(
      'Invalid email or password',
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('new api calls', () => {
  it.each([
    [
      'login (mechanic)',
      () => api.login('mechanic', 'a@b.co', 'pw'),
      'POST',
      '/api/auth/mechanic/login',
      { token: 't' },
      { token: 't' },
    ],
    [
      'login (customer)',
      () => api.login('customer', 'a@b.co', 'pw'),
      'POST',
      '/api/auth/customer/login',
      { token: 't' },
      { token: 't' },
    ],
    ['listMyVehicles', () => api.listMyVehicles(), 'GET', '/api/me/vehicles', { vehicles: [] }, []],
    ['listMyRepairs', () => api.listMyRepairs(), 'GET', '/api/me/repairs', { repairs: [] }, []],
    [
      'getMyRepair',
      () => api.getMyRepair('r/1'),
      'GET',
      '/api/me/repairs/r%2F1',
      { repair: { id: 'r1' } },
      { id: 'r1' },
    ],
    [
      'searchCustomers',
      () => api.listCustomers('pat el'),
      'GET',
      '/api/customers?search=pat%20el',
      { customers: [] },
      [],
    ],
    [
      'listMechanicRepairs',
      () => api.listMechanicRepairs('m/1'),
      'GET',
      '/api/mechanics/m%2F1/repairs',
      { mechanic: { id: 'm1' }, repairs: [] },
      { mechanic: { id: 'm1' }, repairs: [] },
    ],
    [
      'getCustomer',
      () => api.getCustomer('c/1'),
      'GET',
      '/api/customers/c%2F1',
      { customer: { id: 'c1' }, vehicles: [] },
      { customer: { id: 'c1' }, vehicles: [] },
    ],
    [
      'updateCustomer',
      () => api.updateCustomer('c1', { phone: '1' }),
      'PATCH',
      '/api/customers/c1',
      { customer: { id: 'c1' } },
      { id: 'c1' },
    ],
  ])('%s', async (_name, call, method, path, body, expected) => {
    fetchMock.mockResolvedValue(jsonResponse(200, body));

    await expect(call()).resolves.toEqual(expected);
    expect(fetchMock).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
  });

  it('rejects an unknown login role without calling the API', async () => {
    await expect(api.login('admin', 'a@b.co', 'pw')).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deleteCustomer sends DELETE and accepts an empty 204 response', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    });

    await expect(api.deleteCustomer('c1')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/customers/c1',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
