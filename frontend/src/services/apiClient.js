// The logged-in user's JWT, set by AuthProvider. Kept in memory here; AuthProvider decides
// where the session is stored.
let sessionToken = null;
let onUnauthorized = null;

export function setAuthToken(token) {
  sessionToken = token || null;
}

// Called when an authenticated request gets a 401 (expired or invalid token).
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// The session token, or for local development only, a mechanic token from
// frontend/.env.local (VITE_ variables are bundled into the client).
function currentToken() {
  return sessionToken ?? import.meta.env.VITE_MECHANIC_TOKEN ?? '';
}

// Calls the API with the current JWT in the Authorization header.
// Resolves with the parsed JSON (undefined for an empty response), or throws an Error
// carrying the server's message.
export async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  const token = currentToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(path, options);
  if (response.status === 204) {
    return undefined;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && onUnauthorized) {
      onUnauthorized();
    }
    throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  }
  return data;
}

// The signed-in mechanic's id, read from the token's `sub` claim. Used only to label
// "Assign to me"; the server verifies every request itself.
export function getCurrentMechanicId() {
  const payload = currentToken().split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { sub } = JSON.parse(json);
    return typeof sub === 'string' && sub !== '' ? sub : null;
  } catch {
    return null;
  }
}

const LOGIN_ROLES = ['mechanic', 'customer'];
const encode = encodeURIComponent;

export const api = {
  // Resolves with { token, mechanic } or { token, customer }.
  login: async (role, email, password) => {
    if (!LOGIN_ROLES.includes(role)) {
      throw new Error(`Unknown role: ${role}`);
    }
    const res = await fetch(`/api/auth/${role}/login`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message ?? `Login failed (${res.status})`);
    }
    return data;
  },
  listMyVehicles: async () => (await apiRequest('/api/me/vehicles')).vehicles,
  listMyRepairs: async () => (await apiRequest('/api/me/repairs')).repairs,
  getMyRepair: async (id) => (await apiRequest(`/api/me/repairs/${encode(id)}`)).repair,
  listRepairs: async () => (await apiRequest('/api/repairs')).repairs,
  createRepair: async (fields) =>
    (await apiRequest('/api/repairs', { method: 'POST', body: fields })).repair,
  updateRepair: async (id, changes) =>
    (
      await apiRequest(`/api/repairs/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: changes,
      })
    ).repair,
  deleteRepair: async (id) => {
    await apiRequest(`/api/repairs/${encode(id)}`, { method: 'DELETE' });
  },
  listVehicles: async () => (await apiRequest('/api/vehicles')).vehicles,
  createVehicle: async (fields) =>
    (await apiRequest('/api/vehicles', { method: 'POST', body: fields })).vehicle,
  updateVehicle: async (id, changes) =>
    (await apiRequest(`/api/vehicles/${encode(id)}`, { method: 'PATCH', body: changes })).vehicle,
  listCustomers: async (search) => {
    const query = search?.trim() ? `?search=${encode(search.trim())}` : '';
    return (await apiRequest(`/api/customers${query}`)).customers;
  },
  // Resolves with { customer, vehicles }.
  getCustomer: async (id) => apiRequest(`/api/customers/${encode(id)}`),
  updateCustomer: async (id, changes) =>
    (await apiRequest(`/api/customers/${encode(id)}`, { method: 'PATCH', body: changes })).customer,
  deleteCustomer: async (id) => {
    await apiRequest(`/api/customers/${encode(id)}`, { method: 'DELETE' });
  },
  createCustomer: async (fields) =>
    (await apiRequest('/api/customers', { method: 'POST', body: fields })).customer,
  listMechanics: async () => (await apiRequest('/api/mechanics')).mechanics,
  createMechanic: async (fields) =>
    (await apiRequest('/api/mechanics', { method: 'POST', body: fields })).mechanic,
  updateMechanic: async (id, changes) =>
    (await apiRequest(`/api/mechanics/${encode(id)}`, { method: 'PATCH', body: changes })).mechanic,
  deleteMechanic: async (id) => {
    await apiRequest(`/api/mechanics/${encode(id)}`, { method: 'DELETE' });
  },
  // Resolves with { mechanic, repairs }.
  listMechanicRepairs: async (id) => apiRequest(`/api/mechanics/${encode(id)}/repairs`),
};
