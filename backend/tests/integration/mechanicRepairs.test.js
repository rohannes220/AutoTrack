import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

// US-07: a mechanic can view the repairs assigned to a mechanic.
const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';
const NOT_FOUND_BODY = { error: { message: 'Mechanic not found' } };

let app;
let alex;
let casey;
let jordan;
let sedan;

function repairsPath(mechanic) {
  return `/api/mechanics/${mechanic._id ?? mechanic}/repairs`;
}

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
});
beforeEach(async () => {
  alex = await createMechanic();
  casey = await createMechanic({
    name: 'Casey Brooks',
    position: 'Apprentice',
    email: 'casey.brooks@autotrack.test',
  });
  jordan = await createCustomer();
  sedan = await createVehicle(jordan, { licensePlate: 'JRD100' });
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('GET /api/mechanics/:mechanicId/repairs', () => {
  it("returns the mechanic and only that mechanic's repairs, in every status, by number", async () => {
    await insertRepair(sedan, { repairNumber: 'WO-0003', mechanic: alex._id, status: 'Completed' });
    await insertRepair(sedan, { repairNumber: 'WO-0001', mechanic: alex._id, status: 'Pending' });
    await insertRepair(sedan, { repairNumber: 'WO-0002', mechanic: casey._id, status: 'Pending' });
    await insertRepair(sedan, { repairNumber: 'WO-0004', mechanic: null, status: 'Pending' });
    await insertRepair(sedan, {
      repairNumber: 'WO-0005',
      mechanic: alex._id,
      status: 'In Progress',
    });

    const res = await request(app).get(repairsPath(alex)).set(authHeader(casey));

    expect(res.status).toBe(200);
    expect(res.body.mechanic).toEqual({
      id: alex._id.toString(),
      name: 'Alex Rivera',
      position: 'Lead Technician',
    });
    expect(res.body.repairs.map((repair) => [repair.repairNumber, repair.status])).toEqual([
      ['WO-0001', 'Pending'],
      ['WO-0003', 'Completed'],
      ['WO-0005', 'In Progress'],
    ]);
  });

  it('includes the vehicle, customer name and mechanic for each repair', async () => {
    await insertRepair(sedan, { repairNumber: 'WO-0001', mechanic: alex._id });

    const res = await request(app).get(repairsPath(alex)).set(authHeader(alex));

    expect(res.body.repairs[0]).toMatchObject({
      repairNumber: 'WO-0001',
      vehicle: { licensePlate: 'JRD100' },
      customer: { name: 'Jordan Lee' },
      mechanic: { id: alex._id.toString(), name: 'Alex Rivera' },
    });
  });

  it('returns an empty list for a mechanic with no assigned repairs', async () => {
    await insertRepair(sedan, { mechanic: alex._id });

    const res = await request(app).get(repairsPath(casey)).set(authHeader(alex));

    expect(res.status).toBe(200);
    expect(res.body.repairs).toEqual([]);
  });

  it('never exposes login details', async () => {
    await insertRepair(sedan, { mechanic: alex._id });

    const res = await request(app).get(repairsPath(alex)).set(authHeader(alex));

    expect(JSON.stringify(res.body)).not.toMatch(/email|passwordHash|@autotrack|@example/);
  });

  it.each([
    ['an unknown mechanic id', UNKNOWN_ID],
    ['a malformed mechanic id', 'not-an-id'],
    ['a customer id', 'CUSTOMER'],
  ])('returns 404 for %s', async (_name, id) => {
    const mechanicId = id === 'CUSTOMER' ? jordan._id.toString() : id;

    const res = await request(app).get(repairsPath(mechanicId)).set(authHeader(alex));

    expect(res.status).toBe(404);
    expect(res.body).toEqual(NOT_FOUND_BODY);
  });
});

describe('authorization', () => {
  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get(repairsPath(alex));

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    await insertRepair(sedan, { mechanic: alex._id });

    const res = await request(app).get(repairsPath(alex)).set(authHeader(jordan));

    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toMatch(/WO-/);
  });
});
