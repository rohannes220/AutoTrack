import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic } from '../helpers/fixtures.js';

const CUSTOMERS_PATH = '/api/customers';

let app;
let mechanic;

function validBody(overrides = {}) {
  return {
    name: 'Sam Patel',
    email: 'Sam.Patel@Example.test',
    phone: '555-0199',
    temporaryPassword: 'welcome-2026',
    ...overrides,
  };
}

function postCustomer(body, user = mechanic) {
  return request(app).post(CUSTOMERS_PATH).set(authHeader(user)).send(body);
}

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
  await mongoose.syncIndexes();
});
beforeEach(async () => {
  mechanic = await createMechanic();
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('POST /api/customers', () => {
  it('creates a customer account and returns 201 without the password', async () => {
    const res = await postCustomer(validBody());

    expect(res.status).toBe(201);
    expect(res.body.customer).toEqual({
      id: expect.any(String),
      name: 'Sam Patel',
      email: 'sam.patel@example.test',
      phone: '555-0199',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password|welcome-2026/i);
  });

  it('stores only a bcrypt hash of the temporary password', async () => {
    await postCustomer(validBody());

    const stored = await mongoose.connection
      .collection('customers')
      .findOne({ email: 'sam.patel@example.test' });
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toContain('welcome-2026');
    expect(stored.role).toBe('customer');
  });

  it('lets the new customer log in with the temporary password', async () => {
    await postCustomer(validBody());

    const res = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'sam.patel@example.test', password: 'welcome-2026' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('allows the phone to be omitted', async () => {
    const body = validBody();
    delete body.phone;

    const res = await postCustomer(body);

    expect(res.status).toBe(201);
  });

  it('rejects a duplicate email, ignoring case, with 409', async () => {
    await postCustomer(validBody());

    const res = await postCustomer(validBody({ name: 'Other', email: 'SAM.PATEL@example.test' }));

    expect(res.status).toBe(409);
  });

  it.each(['name', 'email', 'temporaryPassword'])(
    'rejects a missing %s with 400',
    async (field) => {
      const body = validBody();
      delete body[field];

      const res = await postCustomer(body);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(field);
    },
  );

  it.each([
    ['an invalid email', { email: 'not-an-email' }],
    ['a temporary password under 8 characters', { temporaryPassword: 'short' }],
    ['a non-string phone', { phone: 5550199 }],
    ['a blank name', { name: '  ' }],
    ['a client-supplied role', { role: 'mechanic' }],
    ['a client-supplied passwordHash', { passwordHash: '$2b$04$abc' }],
    ['an operator as the email', { email: { $ne: null } }],
    ['a $-prefixed key', { $where: '1' }],
  ])('rejects %s with 400', async (_name, overrides) => {
    const res = await postCustomer(validBody(overrides));

    expect(res.status).toBe(400);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).post(CUSTOMERS_PATH).send(validBody());

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    const customer = await createCustomer();

    const res = await postCustomer(validBody(), customer);

    expect(res.status).toBe(403);
  });
});

describe('GET /api/customers', () => {
  it('lists customers sorted by name without password hashes', async () => {
    await createCustomer({ name: 'Zoe Adams', email: 'zoe@example.test' });
    await createCustomer({ name: 'Ben Ortiz', email: 'ben@example.test', phone: undefined });

    const res = await request(app).get(CUSTOMERS_PATH).set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.customers.map((customer) => customer.name)).toEqual(['Ben Ortiz', 'Zoe Adams']);
    expect(res.body.customers[1]).toEqual({
      id: expect.any(String),
      name: 'Zoe Adams',
      email: 'zoe@example.test',
      phone: '555-0100',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|role/);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get(CUSTOMERS_PATH);

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    const customer = await createCustomer();

    const res = await request(app).get(CUSTOMERS_PATH).set(authHeader(customer));

    expect(res.status).toBe(403);
  });
});
