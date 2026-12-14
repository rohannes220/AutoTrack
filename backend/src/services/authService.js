import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { Customer } from '../models/Customer.js';
import { Mechanic } from '../models/Mechanic.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken } from '../utils/jwt.js';

// One message for unknown email and wrong password, so responses don't reveal which emails exist.
const INVALID_CREDENTIALS = 'Invalid email or password';

// Compared against when no account matches, so an unknown email costs the same bcrypt work
// as a wrong password and response time does not reveal which emails exist. The cost factor
// matches the one used for stored hashes.
const DUMMY_HASH_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;
let dummyHash;
function getDummyHash() {
  dummyHash ??= bcrypt.hash('autotrack-timing-equalizer', DUMMY_HASH_ROUNDS);
  return dummyHash;
}

// Finds the account in `Model` by normalized email and checks the password.
// Returns the account and a signed token, or throws the shared 401.
async function authenticate(Model, { email, password }) {
  const account = await Model.findOne({ email: email.trim().toLowerCase() }).select(
    '+passwordHash',
  );

  const hash = account?.passwordHash ?? (await getDummyHash());
  const passwordMatches = (await bcrypt.compare(password, hash)) && Boolean(account);
  if (!passwordMatches) {
    throw new AppError(INVALID_CREDENTIALS, 401);
  }

  const id = account._id.toString();
  const token = signAccessToken({ sub: id, role: account.role });
  return { account, id, token };
}

export async function loginMechanic(credentials) {
  const { account: mechanic, id, token } = await authenticate(Mechanic, credentials);
  return {
    token,
    mechanic: { id, name: mechanic.name, position: mechanic.position },
  };
}

export async function loginCustomer(credentials) {
  const { account: customer, id, token } = await authenticate(Customer, credentials);
  return {
    token,
    customer: { id, name: customer.name },
  };
}
