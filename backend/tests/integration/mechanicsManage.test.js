import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createMechanic } from '../helpers/fixtures.js';

// US-07: any logged-in mechanic can add, edit and delete mechanic accounts (PRD §12).
const MECHANICS_PATH = '/api/mechanics';

let app;
let alex;

const NEW_MECHANIC = {
  name: 'Casey Brooks',
  position: 'Apprentice',
  email: 'Casey.Brooks@AutoTrack.test',
  temporaryPassword: 'temporary-pass-1',
};

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
  await mongoose.syncIndexes();
});
beforeEach(async () => {
  alex = await createMechanic();
});
afterEach(clearTestDb);
afterAll(closeTestDb);

function storedMechanic(email) {
  return mongoose.connection.collection('mechanics').findOne({ email });
}

describe('POST /api/mechanics', () => {
  function post(body, user = alex) {
    return request(app).post(MECHANICS_PATH).set(authHeader(user)).send(body);
  }

  it('creates a mechanic and returns its public fields', async () => {
    const res = await post(NEW_MECHANIC);

    expect(res.status).toBe(201);
    expect(res.body.mechanic).toEqual({
      id: expect.any(String),
      name: 'Casey Brooks',
      position: 'Apprentice',
      email: 'casey.brooks@autotrack.test',
    });
  });

  it('stores the temporary password only as a bcrypt hash, and it can be used to log in', async () => {
    await post(NEW_MECHANIC);

    const stored = await storedMechanic('casey.brooks@autotrack.test');
    expect(stored.role).toBe('mechanic');
    expect(stored.passwordHash).not.toBe(NEW_MECHANIC.temporaryPassword);
    expect(await bcrypt.compare(NEW_MECHANIC.temporaryPassword, stored.passwordHash)).toBe(true);

    const login = await request(app)
      .post('/api/auth/mechanic/login')
      .send({ email: 'casey.brooks@autotrack.test', password: NEW_MECHANIC.temporaryPassword });
    expect(login.status).toBe(200);
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await post({ ...NEW_MECHANIC, email: 'ALEX.RIVERA@autotrack.test' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/);
  });

  it.each([
    ['a missing name', { name: undefined }],
    ['a blank position', { position: '  ' }],
    ['an invalid email', { email: 'not-an-email' }],
    ['a short temporary password', { temporaryPassword: 'short' }],
    ['a non-string email', { email: { $ne: null } }],
    ['an unknown field', { role: 'admin' }],
    ['a passwordHash field', { passwordHash: 'x' }],
  ])('rejects %s with 400', async (_name, change) => {
    const res = await post({ ...NEW_MECHANIC, ...change });

    expect(res.status).toBe(400);
    expect(await storedMechanic('casey.brooks@autotrack.test')).toBeNull();
  });
});
