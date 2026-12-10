import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

const REPAIRS_PATH = '/api/repairs';
const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';

let app;
let mechanic;
let customer;
let vehicle;

function validBody(overrides = {}) {
  return {
    vehicle: vehicle._id.toString(),
    category: 'Engine',
    description: 'Check engine light, misfire on cylinder 2',
    estimatedCost: 450,
    dateReceived: '2026-12-01',
    expectedCompletionDate: '2026-12-05',
    ...overrides,
  };
}

function postRepair(body, user = mechanic) {
  return request(app).post(REPAIRS_PATH).set(authHeader(user)).send(body);
}

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
  await mongoose.syncIndexes();
});
beforeEach(async () => {
  mechanic = await createMechanic();
  customer = await createCustomer();
  vehicle = await createVehicle(customer);
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('POST /api/repairs', () => {
  it('creates an unassigned Pending repair linked to the vehicle and its owner', async () => {
    const res = await postRepair(validBody({ notes: 'Customer waiting' }));

    expect(res.status).toBe(201);
    expect(res.body.repair).toMatchObject({
      id: expect.any(String),
      repairNumber: 'WO-0001',
      category: 'Engine',
      description: 'Check engine light, misfire on cylinder 2',
      estimatedCost: 450,
      status: 'Pending',
      mechanic: null,
      notes: 'Customer waiting',
      dateReceived: '2026-12-01T00:00:00.000Z',
      expectedCompletionDate: '2026-12-05T00:00:00.000Z',
      customer: { id: customer._id.toString(), name: 'Jordan Lee' },
      vehicle: {
        id: vehicle._id.toString(),
        make: 'Toyota',
        model: 'Corolla',
        year: 2018,
        state: 'MA',
        licensePlate: 'ABC123',
      },
    });
  });

  it('numbers repairs sequentially as WO-0001, WO-0002, ...', async () => {
    const first = await postRepair(validBody());
    const second = await postRepair(validBody());

    expect(first.body.repair.repairNumber).toBe('WO-0001');
    expect(second.body.repair.repairNumber).toBe('WO-0002');
  });

  it('gives concurrent creates distinct repair numbers', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => postRepair(validBody())));

    const numbers = responses.map((res) => res.body.repair.repairNumber);
    expect(new Set(numbers).size).toBe(5);
  });

  it('assigns a mechanic when one is given', async () => {
    const res = await postRepair(validBody({ mechanic: mechanic._id.toString() }));

    expect(res.status).toBe(201);
    expect(res.body.repair.mechanic).toEqual({
      id: mechanic._id.toString(),
      name: 'Alex Rivera',
      position: 'Lead Technician',
    });
  });

  it('accepts an explicit null mechanic as unassigned', async () => {
    const res = await postRepair(validBody({ mechanic: null }));

    expect(res.status).toBe(201);
    expect(res.body.repair.mechanic).toBeNull();
  });

  it('never exposes the customer email or password hash', async () => {
    const res = await postRepair(validBody());

    expect(res.body.repair.customer).toEqual({ id: customer._id.toString(), name: 'Jordan Lee' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|jordan\.lee@/);
  });

  it.each([
    'vehicle',
    'category',
    'description',
    'estimatedCost',
    'dateReceived',
    'expectedCompletionDate',
  ])('rejects a missing %s with 400', async (field) => {
    const body = validBody();
    delete body[field];

    const res = await postRepair(body);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(field);
  });

  it.each([
    ['category outside the PRD list', { category: 'Tires' }],
    ['negative estimatedCost', { estimatedCost: -1 }],
    ['estimatedCost as a string', { estimatedCost: '450' }],
    ['unparseable dateReceived', { dateReceived: 'not-a-date' }],
    ['expectedCompletionDate before dateReceived', { expectedCompletionDate: '2026-11-30' }],
    ['blank description', { description: '   ' }],
    ['non-string notes', { notes: 5 }],
    ['malformed vehicle id', { vehicle: 'abc' }],
    ['malformed mechanic id', { mechanic: 'abc' }],
  ])('rejects %s with 400', async (_name, overrides) => {
    const res = await postRepair(validBody(overrides));

    expect(res.status).toBe(400);
  });

  it.each([
    ['customer', { customer: UNKNOWN_ID }],
    ['repairNumber', { repairNumber: 'WO-9999' }],
    ['status', { status: 'Completed' }],
  ])('rejects a client-supplied %s with 400', async (field, overrides) => {
    const res = await postRepair(validBody(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(field);
  });

  it('rejects an unknown vehicle with 400', async () => {
    const res = await postRepair(validBody({ vehicle: UNKNOWN_ID }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/vehicle/);
  });

  it('rejects an unknown mechanic with 400', async () => {
    const res = await postRepair(validBody({ mechanic: UNKNOWN_ID }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/mechanic/);
  });

  it.each([
    ['an operator as the vehicle', { vehicle: { $ne: null } }],
    ['an operator as the mechanic', { mechanic: { $exists: true } }],
    ['a $-prefixed key', { $where: 'sleep(1000)' }],
  ])('rejects %s with 400', async (_name, overrides) => {
    const res = await postRepair(validBody(overrides));

    expect(res.status).toBe(400);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).post(REPAIRS_PATH).send(validBody());

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    const res = await postRepair(validBody(), customer);

    expect(res.status).toBe(403);
  });
});

describe('GET /api/repairs', () => {
  it('lists every repair with vehicle, customer, and mechanic summaries', async () => {
    await insertRepair(vehicle, { repairNumber: 'WO-0001' });
    await insertRepair(vehicle, {
      repairNumber: 'WO-0002',
      mechanic: mechanic._id,
      status: 'In Progress',
    });

    const res = await request(app).get(REPAIRS_PATH).set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.repairs.map((repair) => repair.repairNumber)).toEqual(['WO-0001', 'WO-0002']);
    expect(res.body.repairs[0]).toMatchObject({
      mechanic: null,
      customer: { id: customer._id.toString(), name: 'Jordan Lee' },
      vehicle: { id: vehicle._id.toString(), licensePlate: 'ABC123' },
    });
    expect(res.body.repairs[1].mechanic).toMatchObject({ id: mechanic._id.toString() });
  });

  it('filters by status', async () => {
    await insertRepair(vehicle, { repairNumber: 'WO-0001' });
    await insertRepair(vehicle, {
      repairNumber: 'WO-0002',
      mechanic: mechanic._id,
      status: 'In Progress',
    });

    const res = await request(app)
      .get(REPAIRS_PATH)
      .query({ status: 'In Progress' })
      .set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.repairs.map((repair) => repair.repairNumber)).toEqual(['WO-0002']);
  });

  it('returns an empty list when there are no repairs', async () => {
    const res = await request(app).get(REPAIRS_PATH).set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.repairs).toEqual([]);
  });

  it('rejects an unknown status filter with 400', async () => {
    const res = await request(app).get(`${REPAIRS_PATH}?status=Done`).set(authHeader(mechanic));

    expect(res.status).toBe(400);
  });

  it('rejects an operator in the status filter with 400', async () => {
    const res = await request(app)
      .get(`${REPAIRS_PATH}?status[$ne]=Pending`)
      .set(authHeader(mechanic));

    expect(res.status).toBe(400);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get(REPAIRS_PATH);

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    const res = await request(app).get(REPAIRS_PATH).set(authHeader(customer));

    expect(res.status).toBe(403);
  });
});
