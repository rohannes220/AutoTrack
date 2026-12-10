import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { Customer } from '../models/Customer.js';
import { AppError } from '../utils/AppError.js';

const DUPLICATE_KEY = 11000;
// Lower cost in tests keeps the suite fast; production uses a stronger cost factor.
const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_FIELDS = ['name', 'email', 'phone', 'temporaryPassword'];

function requiredText(body, field) {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(`${field} is required and must be a non-empty string`, 400);
  }
  return value.trim();
}

// Validates and normalizes new-customer input. Unknown keys (including `role`, `passwordHash`,
// and `$` operators) are rejected.
function validateNewCustomer(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be an object', 400);
  }
  const unknown = Object.keys(body).find((key) => !ALLOWED_FIELDS.includes(key));
  if (unknown !== undefined) {
    throw new AppError(`Unknown field: ${unknown}`, 400);
  }

  const name = requiredText(body, 'name');
  const email = requiredText(body, 'email').toLowerCase();
  if (!EMAIL.test(email)) {
    throw new AppError('email must be a valid email address', 400);
  }

  const { temporaryPassword } = body;
  if (typeof temporaryPassword !== 'string' || temporaryPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `temporaryPassword is required and must be at least ${MIN_PASSWORD_LENGTH} characters`,
      400,
    );
  }

  let phone;
  if (body.phone !== undefined) {
    if (typeof body.phone !== 'string') {
      throw new AppError('phone must be a string', 400);
    }
    phone = body.phone.trim();
  }

  return { name, email, phone, temporaryPassword };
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
  const { temporaryPassword, ...fields } = validateNewCustomer(input);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

  try {
    const customer = await Customer.create({ ...fields, passwordHash });
    return toCustomerResponse(customer);
  } catch (err) {
    if (err?.code === DUPLICATE_KEY) {
      throw new AppError('A customer with this email already exists', 409);
    }
    throw err;
  }
}

export async function listCustomers() {
  const customers = await Customer.find().sort({ name: 1 });
  return customers.map(toCustomerResponse);
}
