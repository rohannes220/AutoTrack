import mongoose from 'mongoose';
import { Counter } from '../models/Counter.js';
import { Mechanic } from '../models/Mechanic.js';
import { Repair } from '../models/Repair.js';
import { Vehicle } from '../models/Vehicle.js';
import { AppError } from '../utils/AppError.js';
import { isObjectIdString } from '../utils/validate.js';
import { validateRepairCreate, validateRepairUpdate } from '../utils/validateRepair.js';
import {
  ACTIVE_REPAIR_STATUSES,
  REPAIR_STATUSES,
  assertRepairChangeAllowed,
} from './repairRules.js';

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
    { upsert: true, returnDocument: 'after' },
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

// Applies validated changes after checking the status rules against the stored repair.
export async function updateRepair(repairId, changes) {
  if (!isObjectIdString(repairId)) {
    throw new AppError('Invalid repair id', 400);
  }
  const fields = validateRepairUpdate(changes);

  const repair = await Repair.findById(repairId);
  if (!repair) {
    throw new AppError('Repair not found', 404);
  }

  assertRepairChangeAllowed({ status: repair.status, mechanic: repair.mechanic }, fields);
  if (fields.mechanic) {
    await assertMechanicExists(fields.mechanic);
  }
  assertDateOrder(
    fields.dateReceived ?? repair.dateReceived,
    fields.expectedCompletionDate ?? repair.expectedCompletionDate,
  );

  repair.set(fields);
  try {
    await repair.save();
  } catch (err) {
    // Optimistic concurrency: someone else changed the repair after we read it.
    if (err instanceof mongoose.Error.VersionError) {
      throw new AppError('The repair was changed by someone else; reload and try again', 409);
    }
    throw err;
  }
  return toRepairResponse(await repair.populate(POPULATE));
}

// Deletes a repair that is not Completed (PRD US-05). The status check and the delete are one
// query, so a repair completed at the same moment is never deleted. The status filter is a
// server-built operator, so it is marked trusted to pass the global sanitizeFilter.
export async function deleteRepair(repairId) {
  if (!isObjectIdString(repairId)) {
    throw new AppError('Invalid repair id', 400);
  }
  const deleted = await Repair.findOneAndDelete({
    _id: repairId,
    status: mongoose.trusted({ $in: [...ACTIVE_REPAIR_STATUSES] }),
  });
  if (!deleted) {
    // Nothing matched: either there is no such repair, or it is Completed.
    if (!(await Repair.exists({ _id: repairId }))) {
      throw new AppError('Repair not found', 404);
    }
    throw new AppError('A completed repair cannot be deleted', 409);
  }
}

// What a customer sees of their own repair: no internal notes and no customer block.
function toCustomerRepairResponse(repair) {
  // eslint-disable-next-line no-unused-vars
  const { notes, customer, ...visible } = toRepairResponse(repair);
  return visible;
}

// Customer-facing reads filter only on the authenticated customer's id, never on request input.
export async function listCustomerRepairs(customerId) {
  if (!isObjectIdString(customerId)) {
    return [];
  }
  const repairs = await Repair.find({ customer: customerId })
    .sort({ repairNumber: 1 })
    .populate(POPULATE);
  return repairs.map(toCustomerRepairResponse);
}

// Another customer's repair gets the same 404 as an unknown id, so ownership is not revealed.
export async function getCustomerRepair(customerId, repairId) {
  const repair =
    isObjectIdString(customerId) && isObjectIdString(repairId)
      ? await Repair.findOne({ _id: repairId, customer: customerId }).populate(POPULATE)
      : null;
  if (!repair) {
    throw new AppError('Repair not found', 404);
  }
  return toCustomerRepairResponse(repair);
}

// A mechanic's public details and every repair assigned to them, in all statuses (PRD US-07).
export async function listMechanicRepairs(mechanicId) {
  const mechanic = isObjectIdString(mechanicId)
    ? await Mechanic.findById(mechanicId).select('name position')
    : null;
  if (!mechanic) {
    throw new AppError('Mechanic not found', 404);
  }
  const repairs = await Repair.find({ mechanic: mechanic._id })
    .sort({ repairNumber: 1 })
    .populate(POPULATE);
  return {
    mechanic: summary(mechanic, ['name', 'position']),
    repairs: repairs.map(toRepairResponse),
  };
}
