import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

// US-03: a mechanic can search, view, edit and delete customer records. Customers cannot.
const CUSTOMERS_PATH = '/api/customers';
const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';
const NOT_FOUND_BODY = { error: { message: 'Customer not found' } };

let app;
let mechanic;
let jordan;
let sam;

function customerPath(customer) {
  return `${CUSTOMERS_PATH}/${customer._id ?? customer}`;
}

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
  await mongoose.syncIndexes();
});
beforeEach(async () => {
  mechanic = await createMechanic();
  jordan = await createCustomer();
  sam = await createCustomer({
    name: 'Sam Patel',
    email: 'sam.patel@example.test',
    phone: '555-0199',
  });
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('GET /api/customers?search=', () => {
  function search(term) {
    return request(app).get(CUSTOMERS_PATH).query({ search: term }).set(authHeader(mechanic));
  }

  it('matches part of a name, ignoring case', async () => {
    const res = await search('pAt');

    expect(res.status).toBe(200);
    expect(res.body.customers.map((customer) => customer.name)).toEqual(['Sam Patel']);
  });

  it('matches part of an email or phone number', async () => {
    const byEmail = await search('jordan.lee@');
    const byPhone = await search('0199');

    expect(byEmail.body.customers.map((customer) => customer.name)).toEqual(['Jordan Lee']);
    expect(byPhone.body.customers.map((customer) => customer.name)).toEqual(['Sam Patel']);
  });

  it('treats regular-expression characters as plain text', async () => {
    const res = await search('.*');

    expect(res.status).toBe(200);
    expect(res.body.customers).toEqual([]);
  });

  it('returns every customer for a blank search', async () => {
    const res = await search('   ');

    expect(res.status).toBe(200);
    expect(res.body.customers).toHaveLength(2);
  });

  it.each([
    ['an unknown query parameter', { owner: 'x' }],
    ['a repeated search parameter', 'search=a&search=b'],
  ])('rejects %s with 400', async (_name, query) => {
    const res = await request(app).get(CUSTOMERS_PATH).query(query).set(authHeader(mechanic));

    expect(res.status).toBe(400);
  });
});

describe('GET /api/customers/:customerId', () => {
  it("returns the customer and the customer's vehicles", async () => {
    const sedan = await createVehicle(jordan, { licensePlate: 'JRD100' });
    await createVehicle(sam, { licensePlate: 'SAM300' });

    const res = await request(app).get(customerPath(jordan)).set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.customer).toEqual({
      id: jordan._id.toString(),
      name: 'Jordan Lee',
      email: 'jordan.lee@example.test',
      phone: '555-0100',
    });
    expect(res.body.vehicles.map((vehicle) => vehicle.id)).toEqual([sedan._id.toString()]);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|SAM300/);
  });

  it.each([
    ['an unknown id', UNKNOWN_ID],
    ['a malformed id', 'not-an-id'],
  ])('returns 404 for %s', async (_name, id) => {
    const res = await request(app).get(customerPath(id)).set(authHeader(mechanic));

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });
});

describe('PATCH /api/customers/:customerId', () => {
  function patch(customer, body, user = mechanic) {
    return request(app).patch(customerPath(customer)).set(authHeader(user)).send(body);
  }

  it('updates name, email and phone and returns the customer', async () => {
    const res = await patch(jordan, {
      name: 'Jordan Lee-Park',
      email: 'Jordan.Park@Example.test',
      phone: '555-0222',
    });

    expect(res.status).toBe(200);
    expect(res.body.customer).toEqual({
      id: jordan._id.toString(),
      name: 'Jordan Lee-Park',
      email: 'jordan.park@example.test',
      phone: '555-0222',
    });
  });

  it('changes only the fields that are sent', async () => {
    const res = await patch(jordan, { phone: '555-0333' });

    expect(res.status).toBe(200);
    expect(res.body.customer).toMatchObject({ name: 'Jordan Lee', phone: '555-0333' });
  });

  it('resets the password when a new temporaryPassword is sent', async () => {
    await patch(jordan, { temporaryPassword: 'brand-new-pass' });

    const oldLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'jordan.lee@example.test', password: 'temporary-pass-123' });
    const newLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'jordan.lee@example.test', password: 'brand-new-pass' });

    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  it("rejects another customer's email with 409", async () => {
    const res = await patch(jordan, { email: 'SAM.PATEL@example.test' });

    expect(res.status).toBe(409);
  });

  it.each([
    ['an empty body', {}],
    ['a blank name', { name: ' ' }],
    ['an invalid email', { email: 'nope' }],
    ['a short temporary password', { temporaryPassword: 'short' }],
    ['a client-supplied role', { role: 'mechanic' }],
    ['a client-supplied passwordHash', { passwordHash: '$2b$04$abc' }],
    ['an operator as the name', { name: { $ne: null } }],
  ])('rejects %s with 400', async (_name, body) => {
    const res = await patch(jordan, body);

    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown customer', async () => {
    const res = await patch(UNKNOWN_ID, { phone: '555-0444' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });
});

describe('DELETE /api/customers/:customerId', () => {
  it('deletes a customer with no vehicles and returns 204', async () => {
    const res = await request(app).delete(customerPath(sam)).set(authHeader(mechanic));

    expect(res.status).toBe(204);
    const stored = await mongoose.connection.collection('customers').findOne({ _id: sam._id });
    expect(stored).toBeNull();
  });

  it('refuses to delete a customer who still owns vehicles, with 409', async () => {
    await createVehicle(jordan);

    const res = await request(app).delete(customerPath(jordan)).set(authHeader(mechanic));

    expect(res.status).toBe(409);
    const stored = await mongoose.connection.collection('customers').findOne({ _id: jordan._id });
    expect(stored).not.toBeNull();
  });

  // Found in review of PR #11: relinking a customer's vehicle to someone else left the old
  // repairs pointing at the customer, so deleting them orphaned those repairs.
  it('refuses to delete a customer who still has repairs after their vehicle was relinked, with 409', async () => {
    const vehicle = await createVehicle(jordan);
    const repair = await insertRepair(vehicle);
    await mongoose.connection
      .collection('vehicles')
      .updateOne({ _id: vehicle._id }, { $set: { owner: sam._id } });

    const res = await request(app).delete(customerPath(jordan)).set(authHeader(mechanic));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/repair/i);
    const stored = await mongoose.connection.collection('customers').findOne({ _id: jordan._id });
    expect(stored).not.toBeNull();
    const kept = await mongoose.connection.collection('repairs').findOne({ _id: repair._id });
    expect(kept.customer).toEqual(jordan._id);
  });

  it('returns 404 for an unknown customer', async () => {
    const res = await request(app).delete(customerPath(UNKNOWN_ID)).set(authHeader(mechanic));

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });
});

describe('authorization', () => {
  const calls = () => [
    ['GET', customerPath(jordan), undefined],
    ['PATCH', customerPath(jordan), { phone: '555-0999' }],
    ['DELETE', customerPath(sam), undefined],
  ];

  it('rejects requests without a token with 401', async () => {
    for (const [method, path, body] of calls()) {
      const res = await request(app)[method.toLowerCase()](path).send(body);
      expect(res.status).toBe(401);
    }
  });

  it('rejects customer tokens with 403, even for their own record', async () => {
    for (const [method, path, body] of calls()) {
      const res = await request(app)[method.toLowerCase()](path).set(authHeader(jordan)).send(body);
      expect(res.status).toBe(403);
    }
    const stored = await mongoose.connection.collection('customers').findOne({ _id: sam._id });
    expect(stored).not.toBeNull();
  });
});
