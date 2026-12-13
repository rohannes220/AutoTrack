import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

// US-06: a customer views repairs on their own vehicles, read-only, and never anyone else's.
const ME_REPAIRS_PATH = '/api/me/repairs';
const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';
const NOT_FOUND_BODY = { error: { message: 'Repair not found' } };

let app;
let mechanic;
let jordan;
let sam;
let jordanSedan;
let jordanOilChange;
let jordanBrakeJob;
let samRepair;

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
});
beforeEach(async () => {
  mechanic = await createMechanic();
  jordan = await createCustomer();
  sam = await createCustomer({ name: 'Sam Patel', email: 'sam.patel@example.test' });
  jordanSedan = await createVehicle(jordan, { licensePlate: 'JRD100' });
  const jordanTruck = await createVehicle(jordan, {
    make: 'Ford',
    model: 'F-150',
    licensePlate: 'JRD200',
  });
  const samCoupe = await createVehicle(sam, {
    make: 'Mazda',
    model: 'MX-5',
    licensePlate: 'SAM300',
  });
  jordanOilChange = await insertRepair(jordanSedan, {
    repairNumber: 'WO-0001',
    notes: 'Internal: customer prefers synthetic oil',
  });
  jordanBrakeJob = await insertRepair(jordanTruck, {
    repairNumber: 'WO-0002',
    category: 'Body',
    description: 'Replace rear bumper',
    estimatedCost: 640,
    status: 'In Progress',
    mechanic: mechanic._id,
    expectedCompletionDate: new Date('2026-12-18T00:00:00.000Z'),
  });
  samRepair = await insertRepair(samCoupe, {
    repairNumber: 'WO-0003',
    description: 'Sam-only engine diagnostic',
    category: 'Engine',
  });
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('GET /api/me/repairs', () => {
  it("returns only the authenticated customer's repairs, sorted by repair number", async () => {
    const res = await request(app).get(ME_REPAIRS_PATH).set(authHeader(jordan));

    expect(res.status).toBe(200);
    expect(res.body.repairs.map((repair) => repair.repairNumber)).toEqual(['WO-0001', 'WO-0002']);
    expect(JSON.stringify(res.body)).not.toMatch(/SAM300|Sam-only|WO-0003/);
  });

  it('shows the estimate, status, expected completion and vehicle for each repair', async () => {
    const res = await request(app).get(ME_REPAIRS_PATH).set(authHeader(jordan));

    expect(res.body.repairs[1]).toMatchObject({
      id: jordanBrakeJob._id.toString(),
      repairNumber: 'WO-0002',
      category: 'Body',
      description: 'Replace rear bumper',
      estimatedCost: 640,
      status: 'In Progress',
      expectedCompletionDate: '2026-12-18T00:00:00.000Z',
      vehicle: { make: 'Ford', model: 'F-150', licensePlate: 'JRD200' },
      mechanic: { name: 'Alex Rivera' },
    });
  });

  it('does not expose internal notes, other customer fields, or mechanic emails', async () => {
    const res = await request(app).get(ME_REPAIRS_PATH).set(authHeader(jordan));

    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/Internal: customer prefers|notes/);
    expect(body).not.toMatch(/alex\.rivera@|passwordHash|email/);
  });

  it("ignores customer and vehicle query parameters naming another customer's records", async () => {
    const res = await request(app)
      .get(ME_REPAIRS_PATH)
      .query({ customer: sam._id.toString(), vehicle: samRepair.vehicle.toString() })
      .set(authHeader(jordan));

    expect(res.status).toBe(200);
    expect(res.body.repairs.map((repair) => repair.repairNumber)).toEqual(['WO-0001', 'WO-0002']);
  });

  it('returns an empty list for a customer with no repairs', async () => {
    const riley = await createCustomer({ name: 'Riley Chen', email: 'riley.chen@example.test' });

    const res = await request(app).get(ME_REPAIRS_PATH).set(authHeader(riley));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ repairs: [] });
  });
});

describe('GET /api/me/repairs/:repairId', () => {
  it("returns the customer's own repair", async () => {
    const res = await request(app)
      .get(`${ME_REPAIRS_PATH}/${jordanOilChange._id}`)
      .set(authHeader(jordan));

    expect(res.status).toBe(200);
    expect(res.body.repair).toMatchObject({
      id: jordanOilChange._id.toString(),
      repairNumber: 'WO-0001',
      status: 'Pending',
      estimatedCost: 89.99,
      mechanic: null,
      vehicle: { licensePlate: 'JRD100' },
    });
    expect(res.body.repair).not.toHaveProperty('notes');
  });

  it("returns 404 with no repair data for another customer's repair", async () => {
    const res = await request(app)
      .get(`${ME_REPAIRS_PATH}/${samRepair._id}`)
      .set(authHeader(jordan));

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });

  it.each([
    ['an unknown repair id', UNKNOWN_ID],
    ['a malformed repair id', 'not-an-id'],
  ])('returns 404 for %s', async (_name, id) => {
    const res = await request(app).get(`${ME_REPAIRS_PATH}/${id}`).set(authHeader(jordan));

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });
});

describe('authorization and read-only access', () => {
  const paths = () => [ME_REPAIRS_PATH, `${ME_REPAIRS_PATH}/${jordanOilChange._id}`];

  it('rejects requests without a token with 401', async () => {
    for (const path of paths()) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    }
  });

  it('rejects a mechanic token with 403', async () => {
    for (const path of paths()) {
      const res = await request(app).get(path).set(authHeader(mechanic));
      expect(res.status).toBe(403);
    }
  });

  it('gives customers no way to change their own repairs', async () => {
    const path = `${ME_REPAIRS_PATH}/${jordanOilChange._id}`;
    const attempts = [
      request(app).patch(path).set(authHeader(jordan)).send({ status: 'Completed' }),
      request(app).delete(path).set(authHeader(jordan)),
      request(app).post(ME_REPAIRS_PATH).set(authHeader(jordan)).send({ description: 'x' }),
      request(app)
        .patch(`/api/repairs/${jordanOilChange._id}`)
        .set(authHeader(jordan))
        .send({ status: 'Completed' }),
    ];

    for (const res of await Promise.all(attempts)) {
      expect([403, 404]).toContain(res.status);
    }
    const check = await request(app)
      .get(`${ME_REPAIRS_PATH}/${jordanOilChange._id}`)
      .set(authHeader(jordan));
    expect(check.body.repair.status).toBe('Pending');
  });
});
