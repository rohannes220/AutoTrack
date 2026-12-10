import { AppError } from '../utils/AppError.js';

// Workflow order matters: the dashboard and filters list statuses in this order (PRD US-05).
export const REPAIR_STATUSES = Object.freeze(['Pending', 'In Progress', 'Completed']);

// Statuses that count toward a mechanic's active workload.
export const ACTIVE_REPAIR_STATUSES = Object.freeze(['Pending', 'In Progress']);

export const REPAIR_CATEGORIES = Object.freeze(['Oil', 'Electronics', 'Engine', 'Body']);

// Checks that `changes` may be applied to a repair whose current state is `current`
// ({ status, mechanic }). Throws a 400 for an unknown status and a 409 for a rule violation:
// - Completed is final: nothing about a Completed repair can change.
// - A repair that is In Progress or Completed must have a mechanic.
export function assertRepairChangeAllowed(current, changes) {
  if (current.status === 'Completed') {
    throw new AppError('A completed repair cannot be changed', 409);
  }

  const nextStatus = Object.hasOwn(changes, 'status') ? changes.status : current.status;
  if (!REPAIR_STATUSES.includes(nextStatus)) {
    throw new AppError(`status must be one of: ${REPAIR_STATUSES.join(', ')}`, 400);
  }

  const nextMechanic = Object.hasOwn(changes, 'mechanic') ? changes.mechanic : current.mechanic;
  if (nextStatus !== 'Pending' && !nextMechanic) {
    throw new AppError(
      'A repair must have an assigned mechanic before it can be In Progress or Completed',
      409,
    );
  }
}
