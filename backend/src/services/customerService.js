import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { Customer } from '../models/Customer.js';
import { Repair } from '../models/Repair.js';
import { Vehicle } from '../models/Vehicle.js';
import { AppError } from '../utils/AppError.js';
import { isObjectIdString } from '../utils/validate.js';

const DUPLICATE_KEY = 11000;
// Lower cost in tests keeps the suite fast; production uses a stronger cost factor.
const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_FIELDS = ['name', 'email', 'phone', 'temporaryPassword'];
const NOT_FOUND = 'Customer not found';

function requiredText(body, field) {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(`${field} is required and must be a non-empty string`, 400);
  }
  return value.trim();
}

function assertObjectBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be an object', 400);
  }
  const unknown = Object.keys(body).find((key) => !ALLOWED_FIELDS.includes(key));
  if (unknown !== undefined) {
    throw new AppError(`Unknown field: ${unknown}`, 400);
  }
}

const CHECKS = {
  name: (body) => requiredText(body, 'name'),
  email: (body) => {
    const email = requiredText(body, 'email').toLowerCase();
    if (!EMAIL.test(email)) {
      throw new AppError('email must be a valid email address', 400);
    }
    return email;
  },
  phone: (body) => {
    if (typeof body.phone !== 'string') {
      throw new AppError('phone must be a string', 400);
    }
    return body.phone.trim();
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

// Validates and normalizes customer input. Unknown keys (including `role`, `passwordHash`,
// and `$` operators) are rejected. A new customer needs name, email and temporaryPassword;
// with `partial`, only the supplied fields are checked, but at least one is required.
function validateCustomerFields(body, { partial = false } = {}) {
  assertObjectBody(body);
  const required = partial ? [] : ['name', 'email', 'temporaryPassword'];
  const result = {};
  for (const [field, check] of Object.entries(CHECKS)) {
    if (!required.includes(field) && body[field] === undefined) continue;
    result[field] = check(body);
  }
  if (Object.keys(result).length === 0) {
    throw new AppError('At least one customer field is required', 400);
  }
  return result;
}

function toCustomerResponse(customer) {
  return {
    id: customer._id.toString(),
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
  };
}

// Creates a customer login account with a mechanic-set temporary password (PRD §12, resolved).
export async function createCustomer(input) {
  const { temporaryPassword, ...fields } = validateCustomerFields(input);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
  const customer = await withDuplicateEmailCheck(() =>
    Customer.create({ ...fields, passwordHash }),
  );
  return toCustomerResponse(customer);
}

async function withDuplicateEmailCheck(operation) {
  try {
    return await operation();
  } catch (err) {
    if (err?.code === DUPLICATE_KEY) {
      throw new AppError('A customer with this email already exists', 409);
    }
    throw err;
  }
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Lists customers sorted by name. An optional `search` matches part of the name, email or
// phone, ignoring case; it is escaped, so it is always treated as plain text.
export async function listCustomers(query = {}) {
  const unknown = Object.keys(query).find((key) => key !== 'search');
  if (unknown !== undefined) {
    throw new AppError(`Unknown query parameter: ${unknown}`, 400);
  }
  const { search } = query;
  if (search !== undefined && typeof search !== 'string') {
    throw new AppError('search must be a single string', 400);
  }

  const filter = {};
  const term = search?.trim();
  if (term) {
    const pattern = new RegExp(escapeRegExp(term), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }
  const customers = await Customer.find(filter).sort({ name: 1 });
  return customers.map(toCustomerResponse);
}

async function findCustomerOr404(customerId, { withPasswordHash = false } = {}) {
  const query = isObjectIdString(customerId) ? Customer.findById(customerId) : null;
  const customer = query && (await (withPasswordHash ? query.select('+passwordHash') : query));
  if (!customer) {
    throw new AppError(NOT_FOUND, 404);
  }
  return customer;
}

// A customer record with the vehicles the customer owns.
export async function getCustomer(customerId) {
  const customer = await findCustomerOr404(customerId);
  const vehicles = await Vehicle.find({ owner: customer._id }).sort({ state: 1, licensePlate: 1 });
  return { customer: toCustomerResponse(customer), vehicles };
}

// Edits name, email or phone. A new temporaryPassword replaces the stored hash.
export async function updateCustomer(customerId, changes) {
  const { temporaryPassword, ...fields } = validateCustomerFields(changes, { partial: true });
  // The hash is loaded only when it is about to be replaced; it is never returned.
  const customer = await findCustomerOr404(customerId, {
    withPasswordHash: temporaryPassword !== undefined,
  });
  customer.set(fields);
  if (temporaryPassword !== undefined) {
    customer.passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
  }
  await withDuplicateEmailCheck(() => customer.save());
  return toCustomerResponse(customer);
}

// Deletes a customer. A customer who still owns vehicles, or still has repair records (for
// example after their vehicle was relinked to someone else), is kept (409), so vehicles and
// repairs never point at a missing customer.
export async function deleteCustomer(customerId) {
  const customer = await findCustomerOr404(customerId);
  if (await Vehicle.exists({ owner: customer._id })) {
    throw new AppError('This customer still owns vehicles; relink them before deleting', 409);
  }
  if (await Repair.exists({ customer: customer._id })) {
    throw new AppError('This customer still has repair records and cannot be deleted', 409);
  }
  await customer.deleteOne();
}
