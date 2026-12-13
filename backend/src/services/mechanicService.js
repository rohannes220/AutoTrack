import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { Mechanic } from '../models/Mechanic.js';
import { Repair } from '../models/Repair.js';
import { AppError } from '../utils/AppError.js';
import { isObjectIdString } from '../utils/validate.js';
import { ACTIVE_REPAIR_STATUSES } from './repairRules.js';

const DUPLICATE_KEY = 11000;
// Lower cost in tests keeps the suite fast; production uses a stronger cost factor.
const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function requiredText(body, field) {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(`${field} is required and must be a non-empty string`, 400);
  }
  return value.trim();
}

const CHECKS = {
  name: (body) => requiredText(body, 'name'),
  position: (body) => requiredText(body, 'position'),
  email: (body) => {
    const email = requiredText(body, 'email').toLowerCase();
    if (!EMAIL.test(email)) {
      throw new AppError('email must be a valid email address', 400);
    }
    return email;
  },
  temporaryPassword: (body) => {
    const { temporaryPassword } = body;
    if (typeof temporaryPassword !== 'string' || temporaryPassword.length < MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `temporaryPassword is required and must be at least ${MIN_PASSWORD_LENGTH} characters`,
        400,
      );
    }
    return temporaryPassword;
  },
};

// Validates and normalizes mechanic input against an allowlist: unknown keys (including
// `role`, `passwordHash`, and `$` operators) are rejected with 400. With `partial`, only the
// supplied fields are checked, but at least one is required.
function validateMechanicFields(body, allowed, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be an object', 400);
  }
  const unknown = Object.keys(body).find((key) => !allowed.includes(key));
  if (unknown !== undefined) {
    throw new AppError(`Unknown field: ${unknown}`, 400);
  }
  const result = {};
  for (const field of allowed) {
    if (partial && body[field] === undefined) continue;
    result[field] = CHECKS[field](body);
  }
  if (Object.keys(result).length === 0) {
    throw new AppError('At least one mechanic field is required', 400);
  }
  return result;
}

function toMechanicResponse(mechanic) {
  return {
    id: mechanic._id.toString(),
    name: mechanic.name,
    position: mechanic.position,
    email: mechanic.email,
  };
}

async function withDuplicateEmailCheck(operation) {
  try {
    return await operation();
  } catch (err) {
    if (err?.code === DUPLICATE_KEY) {
      throw new AppError('A mechanic with this email already exists', 409);
    }
    throw err;
  }
}

// Creates a mechanic login account with a temporary password, stored only as a bcrypt hash.
export async function createMechanic(input) {
  const { temporaryPassword, ...fields } = validateMechanicFields(input, [
    'name',
    'position',
    'email',
    'temporaryPassword',
  ]);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
  const mechanic = await withDuplicateEmailCheck(() =>
    Mechanic.create({ ...fields, passwordHash }),
  );
  return toMechanicResponse(mechanic);
}

async function findMechanicOr404(mechanicId) {
  const mechanic = isObjectIdString(mechanicId) ? await Mechanic.findById(mechanicId) : null;
  if (!mechanic) {
    throw new AppError('Mechanic not found', 404);
  }
  return mechanic;
}

// Edits a mechanic's name, position or email. The password and role cannot be changed here.
export async function updateMechanic(mechanicId, changes) {
  const fields = validateMechanicFields(changes, ['name', 'position', 'email'], { partial: true });
  const mechanic = await findMechanicOr404(mechanicId);
  mechanic.set(fields);
  await withDuplicateEmailCheck(() => mechanic.save());
  return toMechanicResponse(mechanic);
}

// Deletes a mechanic. A mechanic assigned to any repair, in any status, is kept (409), so
// repair history never points at a missing mechanic. `currentMechanicId` is the signed-in
// mechanic, who cannot delete their own account.
export async function deleteMechanic(mechanicId, currentMechanicId) {
  const mechanic = await findMechanicOr404(mechanicId);
  // Compare the stored id, not the URL text: ObjectId hex is case-insensitive.
  if (mechanic._id.toString() === currentMechanicId) {
    throw new AppError('You cannot delete your own account', 400);
  }
  if (await Repair.exists({ mechanic: mechanic._id })) {
    throw new AppError('This mechanic is assigned to repairs; reassign their repairs first', 409);
  }
  await mechanic.deleteOne();
}
