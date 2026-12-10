import { REPAIR_CATEGORIES } from '../services/repairRules.js';
import { AppError } from './AppError.js';
import { isObjectIdString } from './validate.js';

// YYYY-MM-DD, optionally followed by an ISO time.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

function text(field) {
  return (value) => {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new AppError(`${field} is required and must be a non-empty string`, 400);
    }
    return value.trim();
  };
}

function date(field) {
  return (value) => {
    if (typeof value !== 'string' || !ISO_DATE.test(value) || Number.isNaN(Date.parse(value))) {
      throw new AppError(`${field} must be a date in YYYY-MM-DD format`, 400);
    }
    return new Date(value);
  };
}

function objectId(field) {
  return (value) => {
    if (!isObjectIdString(value)) {
      throw new AppError(`${field} must be a valid id`, 400);
    }
    return value;
  };
}

// One checker per accepted field; each returns the normalized value or throws a 400.
const FIELDS = {
  vehicle: objectId('vehicle'),
  mechanic: (value) => (value === null ? null : objectId('mechanic')(value)),
  category: (value) => {
    if (!REPAIR_CATEGORIES.includes(value)) {
      throw new AppError(`category must be one of: ${REPAIR_CATEGORIES.join(', ')}`, 400);
    }
    return value;
  },
  description: text('description'),
  estimatedCost: (value) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new AppError('estimatedCost must be a number of at least 0', 400);
    }
    return value;
  },
  dateReceived: date('dateReceived'),
  expectedCompletionDate: date('expectedCompletionDate'),
  notes: (value) => {
    if (typeof value !== 'string') {
      throw new AppError('notes must be a string', 400);
    }
    return value.trim();
  },
  // Status values are checked by the repair rules, which know the current state.
  status: (value) => value,
};

const CREATE_REQUIRED = [
  'vehicle',
  'category',
  'description',
  'estimatedCost',
  'dateReceived',
  'expectedCompletionDate',
];
const CREATE_OPTIONAL = ['mechanic', 'notes'];
// The vehicle (and so the customer) of an existing repair cannot be changed (PRD US-05).
const UPDATE_ALLOWED = [
  'mechanic',
  'category',
  'description',
  'estimatedCost',
  'dateReceived',
  'expectedCompletionDate',
  'notes',
  'status',
];

function assertPlainObject(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be an object', 400);
  }
}

// Rejects any key not in `allowed`, including `$` operators and server-owned fields.
function assertOnlyAllowedKeys(body, allowed) {
  const unknown = Object.keys(body).find((key) => !allowed.includes(key));
  if (unknown !== undefined) {
    throw new AppError(`Unknown field: ${unknown}`, 400);
  }
}

function pick(body, fields) {
  const result = {};
  for (const field of fields) {
    if (Object.hasOwn(body, field)) {
      result[field] = FIELDS[field](body[field]);
    }
  }
  return result;
}

export function validateRepairCreate(body) {
  assertPlainObject(body);
  assertOnlyAllowedKeys(body, [...CREATE_REQUIRED, ...CREATE_OPTIONAL]);
  const missing = CREATE_REQUIRED.find((field) => !Object.hasOwn(body, field));
  if (missing !== undefined) {
    throw new AppError(`${missing} is required`, 400);
  }
  return pick(body, [...CREATE_REQUIRED, ...CREATE_OPTIONAL]);
}

export function validateRepairUpdate(body) {
  assertPlainObject(body);
  assertOnlyAllowedKeys(body, UPDATE_ALLOWED);
  const fields = pick(body, UPDATE_ALLOWED);
  if (Object.keys(fields).length === 0) {
    throw new AppError('At least one repair field is required', 400);
  }
  return fields;
}
