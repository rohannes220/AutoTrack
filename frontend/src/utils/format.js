export const REPAIR_STATUSES = ['Pending', 'In Progress', 'Completed'];
export const REPAIR_CATEGORIES = ['Oil', 'Electronics', 'Engine', 'Body'];

// "2018 Toyota Corolla (MA ABC123)"
export function vehicleLabel(vehicle) {
  if (!vehicle) return 'Unknown vehicle';
  const { year, make, model, state, licensePlate } = vehicle;
  return `${year} ${make} ${model} (${state} ${licensePlate})`;
}

// Dates come from the API as ISO strings at UTC midnight; show the calendar date only.
export function formatDate(iso) {
  return typeof iso === 'string' ? iso.slice(0, 10) : '';
}

export function formatCost(amount) {
  return typeof amount === 'number' ? `$${amount.toFixed(2)}` : '';
}
