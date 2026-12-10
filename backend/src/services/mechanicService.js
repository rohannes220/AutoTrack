import { Mechanic } from '../models/Mechanic.js';
import { Repair } from '../models/Repair.js';
import { ACTIVE_REPAIR_STATUSES } from './repairRules.js';

// Lists mechanics by name with their number of active (Pending or In Progress) repairs.
// Only public fields are returned; login details never leave the server.
export async function listMechanicsWithActiveRepairs() {
  const [mechanics, counts] = await Promise.all([
    Mechanic.find().select('name position').sort({ name: 1 }),
    Repair.aggregate([
      { $match: { mechanic: { $ne: null }, status: { $in: [...ACTIVE_REPAIR_STATUSES] } } },
      { $group: { _id: '$mechanic', count: { $sum: 1 } } },
    ]),
  ]);

  const activeById = new Map(counts.map(({ _id, count }) => [_id.toString(), count]));
  return mechanics.map((mechanic) => ({
    id: mechanic._id.toString(),
    name: mechanic.name,
    position: mechanic.position,
    activeRepairs: activeById.get(mechanic._id.toString()) ?? 0,
  }));
}
