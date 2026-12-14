import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

const MECHANICS_PATH = '/api/mechanics';

let app;

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
});
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('GET /api/mechanics', () => {
  it('lists mechanics by name with their count of Pending and In Progress repairs', async () => {
    const alex = await createMechanic();
    const casey = await createMechanic({
      name: 'Casey Brooks',
      position: 'Apprentice',
      email: 'casey.brooks@autotrack.test',
    });
    const customer = await createCustomer();
    const vehicle = await createVehicle(customer);
    await insertRepair(vehicle, { mechanic: alex._id, status: 'Pending' });
    await insertRepair(vehicle, { mechanic: alex._id, status: 'In Progress' });
    await insertRepair(vehicle, { mechanic: alex._id, status: 'Completed' });
    await insertRepair(vehicle, { mechanic: null, status: 'Pending' });

    const res = await request(app).get(MECHANICS_PATH).set(authHeader(alex));

    expect(res.status).toBe(200);
    expect(res.body.mechanics).toEqual([
      {
        id: alex._id.toString(),
        name: 'Alex Rivera',
        position: 'Lead Technician',
        activeRepairs: 2,
      },
      {
        id: casey._id.toString(),
        name: 'Casey Brooks',
        position: 'Apprentice',
        activeRepairs: 0,
      },
    ]);
  });

  it('never exposes login details', async () => {
    const mechanic = await createMechanic();

    const res = await request(app).get(MECHANICS_PATH).set(authHeader(mechanic));

    expect(res.status).toBe(200);
    expect(res.body.mechanics).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toMatch(/email|passwordHash|role|@autotrack/);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get(MECHANICS_PATH);

    expect(res.status).toBe(401);
  });

  it('rejects a customer token with 403', async () => {
    const customer = await createCustomer();

    const res = await request(app).get(MECHANICS_PATH).set(authHeader(customer));

    expect(res.status).toBe(403);
  });
});
