import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, apiRequest, getCurrentMechanicId } from './apiClient.js';

// Builds an unsigned JWT-shaped string; the client only decodes it, never verifies it.
function fakeToken(payload) {
  const encode = (value) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const TOKEN = fakeToken({ sub: '64b7f0c2a1b2c3d4e5f60718', role: 'mechanic' });

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

let fetchMock;

beforeEach(() => {
  vi.stubEnv('VITE_MECHANIC_TOKEN', TOKEN);
  fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('sends the mechanic token in the Authorization header', async () => {
    await apiRequest('/api/repairs');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/repairs',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: `Bearer ${TOKEN}` }),
      }),
    );
  });

  it('sends a JSON body with a JSON content type', async () => {
    await apiRequest('/api/customers', { method: 'POST', body: { name: 'Sam' } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(options.body).toBe(JSON.stringify({ name: 'Sam' }));
  });

  it('returns the parsed JSON response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { repairs: [{ id: '1' }] }));

    await expect(apiRequest('/api/repairs')).resolves.toEqual({ repairs: [{ id: '1' }] });
  });

  it("throws the server's error message on a failed response", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, { error: { message: 'A completed repair cannot be changed' } }),
    );

    await expect(apiRequest('/api/repairs/1', { method: 'PATCH', body: {} })).rejects.toThrow(
      'A completed repair cannot be changed',
    );
  });

  it('throws a generic message when the error response is not JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: () => Promise.reject(new SyntaxError('Unexpected token')),
    });

    await expect(apiRequest('/api/repairs')).rejects.toThrow('Request failed (502)');
  });
});

describe('getCurrentMechanicId', () => {
  it("returns the token's subject", () => {
    expect(getCurrentMechanicId()).toBe('64b7f0c2a1b2c3d4e5f60718');
  });

  it('returns null when no token is configured', () => {
    vi.stubEnv('VITE_MECHANIC_TOKEN', '');

    expect(getCurrentMechanicId()).toBeNull();
  });

  it('returns null for a malformed token', () => {
    vi.stubEnv('VITE_MECHANIC_TOKEN', 'not-a-jwt');

    expect(getCurrentMechanicId()).toBeNull();
  });
});

describe('api', () => {
  it.each([
    ['listRepairs', () => api.listRepairs(), 'GET', '/api/repairs', { repairs: [] }, []],
    ['listVehicles', () => api.listVehicles(), 'GET', '/api/vehicles', { vehicles: [] }, []],
    ['listCustomers', () => api.listCustomers(), 'GET', '/api/customers', { customers: [] }, []],
    ['listMechanics', () => api.listMechanics(), 'GET', '/api/mechanics', { mechanics: [] }, []],
    [
      'createRepair',
      () => api.createRepair({ category: 'Oil' }),
      'POST',
      '/api/repairs',
      { repair: { id: 'r1' } },
      { id: 'r1' },
    ],
    [
      'updateRepair',
      () => api.updateRepair('r1', { status: 'In Progress' }),
      'PATCH',
      '/api/repairs/r1',
      { repair: { id: 'r1' } },
      { id: 'r1' },
    ],
    [
      'createVehicle',
      () => api.createVehicle({ make: 'Ford' }),
      'POST',
      '/api/vehicles',
      { vehicle: { id: 'v1' } },
      { id: 'v1' },
    ],
    [
      'updateVehicle',
      () => api.updateVehicle('v1', { color: 'Red' }),
      'PATCH',
      '/api/vehicles/v1',
      { vehicle: { id: 'v1', color: 'Red' } },
      { id: 'v1', color: 'Red' },
    ],
    [
      'createCustomer',
      () => api.createCustomer({ name: 'Sam' }),
      'POST',
      '/api/customers',
      { customer: { id: 'c1' } },
      { id: 'c1' },
    ],
  ])('%s calls %s and unwraps the response', async (_name, call, method, path, body, expected) => {
    fetchMock.mockResolvedValue(jsonResponse(200, body));

    await expect(call()).resolves.toEqual(expected);
    expect(fetchMock).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
  });

  it('encodes the repair id in the update path', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { repair: {} }));

    await api.updateRepair('../vehicles', { notes: 'x' });

    expect(fetchMock.mock.calls[0][0]).toBe('/api/repairs/..%2Fvehicles');
  });

  it('updateVehicle sends the changes as JSON to the encoded vehicle path', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { vehicle: {} }));

    await api.updateVehicle('../customers', { owner: 'c2' });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/vehicles/..%2Fcustomers',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ owner: 'c2' }) }),
    );
  });

  it('deleteRepair sends DELETE to the encoded repair path and resolves on 204', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: () => Promise.reject() });

    await expect(api.deleteRepair('../vehicles')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/repairs/..%2Fvehicles',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
