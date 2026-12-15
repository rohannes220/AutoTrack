import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic } from '../helpers/fixtures.js';

// bcrypt uses only the first 72 bytes of a password, so a longer temporaryPassword would be
// silently truncated. The limit is in bytes, not characters. (Bodies over Express's JSON limit
// are already refused with 413 before validation.)
const MAX_BYTES = 72;
const ascii = (bytes) => 'a'.repeat(bytes);
// 'é' is 2 bytes in UTF-8: 37 of them are 37 characters but 74 bytes.
const MULTIBYTE_OVER = 'é'.repeat(37);

let app;
let alex;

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

const TOO_LONG = [
  ['73 ASCII characters', ascii(MAX_BYTES + 1)],
  ['37 two-byte characters (74 bytes)', MULTIBYTE_OVER],
];

describe('POST /api/mechanics temporaryPassword length', () => {
  function post(temporaryPassword) {
    return request(app).post('/api/mechanics').set(authHeader(alex)).send({
      name: 'Casey Brooks',
      position: 'Apprentice',
      email: 'casey.brooks@autotrack.test',
      temporaryPassword,
    });
  }

  it('accepts exactly 72 bytes', async () => {
    expect((await post(ascii(MAX_BYTES))).status).toBe(201);
  });

  it.each(TOO_LONG)('rejects %s with 400', async (_name, password) => {
    const res = await post(password);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/72 bytes/);
  });
});

describe('customer temporaryPassword length', () => {
  function post(temporaryPassword) {
    return request(app).post('/api/customers').set(authHeader(alex)).send({
      name: 'Sam Patel',
      email: 'sam.patel@example.test',
      temporaryPassword,
    });
  }

  it('accepts exactly 72 bytes on create', async () => {
    expect((await post(ascii(MAX_BYTES))).status).toBe(201);
  });

  it.each(TOO_LONG)('rejects %s on create with 400', async (_name, password) => {
    const res = await post(password);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/72 bytes/);
  });

  it.each(TOO_LONG)('rejects %s on a password reset with 400', async (_name, password) => {
    const jordan = await createCustomer();

    const res = await request(app)
      .patch(`/api/customers/${jordan._id}`)
      .set(authHeader(alex))
      .send({ temporaryPassword: password });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/72 bytes/);
  });
});
