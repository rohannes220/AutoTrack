import { Customer } from '../models/Customer.js';
import { Mechanic } from '../models/Mechanic.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { isObjectIdString } from '../utils/validate.js';

const BEARER = /^Bearer (\S+)$/i;

// Verifies the Bearer JWT and sets req.user = { id, role }. Any failure is a 401.
export function requireAuth(req, res, next) {
  const match = BEARER.exec(req.headers.authorization ?? '');
  if (!match) {
    return next(new AppError('Authentication required', 401));
  }

  let payload;
  try {
    payload = verifyAccessToken(match[1]);
  } catch {
    return next(new AppError('Invalid or expired token', 401));
  }

  const { sub, role } = payload;
  if (typeof sub !== 'string' || sub === '' || typeof role !== 'string' || role === '') {
    return next(new AppError('Invalid or expired token', 401));
  }

  req.user = { id: sub, role };
  return next();
}

const ACCOUNT_MODELS = { mechanic: Mechanic, customer: Customer };

// Rejects (401) a token whose account no longer exists, e.g. a deleted mechanic or customer:
// the signature alone stays valid until the token expires. Use right after requireAuth.
// The account is looked up in the collection for the token's role, so a customer id
// claiming the mechanic role is refused too.
export async function requireAccount(req, res, next) {
  const model = ACCOUNT_MODELS[req.user?.role];
  const id = req.user?.id;
  if (!model || !isObjectIdString(id) || !(await model.exists({ _id: id }))) {
    return next(new AppError('Invalid or expired token', 401));
  }
  return next();
}

// Allows only users whose role is one of `roles`. Use after requireAuth.
// No authenticated user is a 401; an authenticated user with the wrong role is a 403.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Forbidden', 403));
    }
    return next();
  };
}
