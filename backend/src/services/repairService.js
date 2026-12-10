import { Counter } from '../models/Counter.js';
import { Mechanic } from '../models/Mechanic.js';
import { Repair } from '../models/Repair.js';
import { Vehicle } from '../models/Vehicle.js';
import { AppError } from '../utils/AppError.js';
import { validateRepairCreate } from '../utils/validateRepair.js';
import { REPAIR_STATUSES } from './repairRules.js';

// Only these fields of related documents are returned; never emails or password hashes.
const POPULATE = [
  { path: 'vehicle', select: 'make model year state licensePlate' },
  { path: 'customer', select: 'name' },
  { path: 'mechanic', select: 'name position' },
];

function summary(doc, fields) {
  if (!doc) return null;
  const result = { id: doc._id.toString() };
  for (const field of fields) {
    result[field] = doc[field];
  }
  return result;
}

// The API shape of a populated repair.
function toRepairResponse(repair) {
  return {
    id: repair._id.toString(),
    repairNumber: repair.repairNumber,
    category: repair.category,
    description: repair.description,
    estimatedCost: repair.estimatedCost,
    status: repair.status,
    dateReceived: repair.dateReceived,
    expectedCompletionDate: repair.expectedCompletionDate,
    notes: repair.notes,
    vehicle: summary(repair.vehicle, ['make', 'model', 'year', 'state', 'licensePlate']),
    customer: summary(repair.customer, ['name']),
    mechanic: summary(repair.mechanic, ['name', 'position']),
    createdAt: repair.createdAt,
    updatedAt: repair.updatedAt,
  };
}

// Atomically takes the next number, so concurrent creates never share one: WO-0001, WO-0002, ...
async function nextRepairNumber() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'repairNumber' },
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  );
  return `WO-${String(counter.seq).padStart(4, '0')}`;
}

async function assertMechanicExists(mechanicId) {
  if (!(await Mechanic.exists({ _id: mechanicId }))) {
    throw new AppError('mechanic must be an existing mechanic', 400);
  }
}

function assertDateOrder(dateReceived, expectedCompletionDate) {
  if (expectedCompletionDate < dateReceived) {
    throw new AppError('expectedCompletionDate cannot be before dateReceived', 400);
  }
}

export async function createRepair(input) {
  const fields = validateRepairCreate(input);
  assertDateOrder(fields.dateReceived, fields.expectedCompletionDate);

  const vehicle = await Vehicle.findById(fields.vehicle).select('owner');
  if (!vehicle) {
    throw new AppError('vehicle must be an existing vehicle', 400);
  }
  if (fields.mechanic) {
    await assertMechanicExists(fields.mechanic);
  }

  const repair = await Repair.create({
    ...fields,
    customer: vehicle.owner,
    repairNumber: await nextRepairNumber(),
    status: 'Pending',
  });
  return toRepairResponse(await repair.populate(POPULATE));
}

// Lists repairs, optionally filtered by status. Only a `status` query parameter is accepted.
export async function listRepairs(query = {}) {
  const unknown = Object.keys(query).find((key) => key !== 'status');
  if (unknown !== undefined) {
    throw new AppError(`Unknown query parameter: ${unknown}`, 400);
  }

  const filter = {};
  if (query.status !== undefined) {
    if (!REPAIR_STATUSES.includes(query.status)) {
      throw new AppError(`status must be one of: ${REPAIR_STATUSES.join(', ')}`, 400);
    }
    filter.status = query.status;
  }

  const repairs = await Repair.find(filter).sort({ repairNumber: 1 }).populate(POPULATE);
  return repairs.map(toRepairResponse);
}
