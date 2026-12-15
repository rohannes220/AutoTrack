import { AppError } from './AppError.js';
import { MAX_MODEL_YEAR, MIN_MODEL_YEAR, US_STATE_CODES } from './usStates.js';
import { VEHICLE_COLORS } from './vehicleColors.js';

// Returns only the named fields, each guaranteed to be a non-empty string.
// Objects such as { $ne: null } are rejected here, before any query is built.
export function requireStrings(body, fields) {
  const source = body !== null && typeof body === 'object' ? body : {};
  const result = {};
  for (const field of fields) {
    const value = source[field];
    if (typeof value !== 'string' || value.trim() === '') {
      throw new AppError(`${field} is required and must be a non-empty string`, 400);
    }
    result[field] = value;
  }
  return result;
}

const MIN_PASSWORD_LENGTH = 8;
// bcrypt uses only the first 72 bytes of a password; anything longer would be silently cut off.
const MAX_PASSWORD_BYTES = 72;

// Checks a mechanic-set temporary password: at least 8 characters and at most 72 UTF-8 bytes.
export function checkTemporaryPassword(value) {
  if (typeof value !== 'string' || value.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `temporaryPassword is required and must be at least ${MIN_PASSWORD_LENGTH} characters`,
      400,
    );
  }
  if (Buffer.byteLength(value, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new AppError(`temporaryPassword must be at most ${MAX_PASSWORD_BYTES} bytes`, 400);
  }
  return value;
}

const OBJECT_ID = /^[0-9a-f]{24}$/i;

// True only for a 24-character hex string, so values like { $ne: null } never reach a query.
export function isObjectIdString(value) {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

function text(field) {
  return (value) => {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new AppError(`${field} is required and must be a non-empty string`, 400);
    }
    return value.trim();
  };
}

// One checker per allowed vehicle field; each returns the normalized value or throws a 400.
const VEHICLE_FIELDS = {
  make: text('make'),
  model: text('model'),
  year: (value) => {
    if (!Number.isInteger(value) || value < MIN_MODEL_YEAR || value > MAX_MODEL_YEAR) {
      throw new AppError(`year must be between ${MIN_MODEL_YEAR} and ${MAX_MODEL_YEAR}`, 400);
    }
    return value;
  },
  color: (value) => {
    const wanted = typeof value === 'string' ? value.trim().toLowerCase() : undefined;
    const color = VEHICLE_COLORS.find((name) => name.toLowerCase() === wanted);
    if (color === undefined) {
      throw new AppError(`color must be one of: ${VEHICLE_COLORS.join(', ')}`, 400);
    }
    return color;
  },
  state: (value) => {
    const state = text('state')(value).toUpperCase();
    if (!US_STATE_CODES.includes(state)) {
      throw new AppError('state must be a two-letter US state code', 400);
    }
    return state;
  },
  licensePlate: (value) => text('licensePlate')(value).toUpperCase(),
  owner: (value) => {
    if (!isObjectIdString(value)) {
      throw new AppError('owner must be a customer id', 400);
    }
    return value;
  },
};

// Validates and normalizes vehicle input. Unknown keys, including `$` operators, are rejected.
// With `partial`, only the supplied fields are checked, but at least one is required.
export function validateVehicleFields(body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be an object', 400);
  }

  const unknown = Object.keys(body).find((key) => !Object.hasOwn(VEHICLE_FIELDS, key));
  if (unknown !== undefined) {
    throw new AppError(`Unknown field: ${unknown}`, 400);
  }

  const result = {};
  for (const [field, check] of Object.entries(VEHICLE_FIELDS)) {
    if (partial && !Object.hasOwn(body, field)) continue;
    result[field] = check(body[field]);
  }

  if (Object.keys(result).length === 0) {
    throw new AppError('At least one vehicle field is required', 400);
  }
  return result;
}
