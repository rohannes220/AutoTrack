// Temporary until the login page exists: a mechanic token from frontend/.env.local.
// VITE_ variables are bundled into the client, so this is for local development only.
function mechanicToken() {
  return import.meta.env.VITE_MECHANIC_TOKEN ?? '';
}

// Calls the API with the mechanic's JWT in the Authorization header.
// Resolves with the parsed JSON, or throws an Error carrying the server's message.
export async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  const token = mechanicToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  }
  return data;
}

// The signed-in mechanic's id, read from the token's `sub` claim. Used only to label
// "Assign to me"; the server verifies every request itself.
export function getCurrentMechanicId() {
  const payload = mechanicToken().split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { sub } = JSON.parse(json);
    return typeof sub === 'string' && sub !== '' ? sub : null;
  } catch {
    return null;
  }
}

export const api = {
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
  listVehicles: async () => (await apiRequest('/api/vehicles')).vehicles,
  createVehicle: async (fields) =>
    (await apiRequest('/api/vehicles', { method: 'POST', body: fields })).vehicle,
  listCustomers: async () => (await apiRequest('/api/customers')).customers,
  createCustomer: async (fields) =>
    (await apiRequest('/api/customers', { method: 'POST', body: fields })).customer,
  listMechanics: async () => (await apiRequest('/api/mechanics')).mechanics,
};
