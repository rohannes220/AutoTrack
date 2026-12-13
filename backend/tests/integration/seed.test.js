import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { DEMO_LOGINS } from '../../src/seed/seedData.js';
import { seedDatabase } from '../../src/seed/seed.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';

let app;

beforeAll(async () => {
  await connectTestDb();
  app = createApp();
});
afterEach(clearTestDb);
afterAll(closeTestDb);

async function login(role) {
  const res = await request(app).post(`/api/auth/${role}/login`).send(DEMO_LOGINS[role]);
  expect(res.status).toBe(200);
  return { Authorization: `Bearer ${res.body.token}` };
}

describe('seedDatabase', () => {
  it('replaces existing data and reports what it inserted', async () => {
    await mongoose.connection.collection('customers').insertOne({ name: 'Old', email: 'old@x.y' });

    const counts = await seedDatabase();

    expect(counts).toEqual({ mechanics: 5, customers: 20, vehicles: 20, repairs: 22 });
    expect(await mongoose.connection.collection('customers').countDocuments()).toBe(20);
    expect(
      await mongoose.connection.collection('customers').findOne({ email: 'old@x.y' }),
    ).toBeNull();
  });

  it('stores only bcrypt hashes, never plain passwords', async () => {
    await seedDatabase();

    const accounts = [
      ...(await mongoose.connection.collection('mechanics').find().toArray()),
      ...(await mongoose.connection.collection('customers').find().toArray()),
    ];
    for (const account of accounts) {
      expect(account.passwordHash).toMatch(/^\$2[aby]\$/);
      expect(account).not.toHaveProperty('password');
    }
  });

  it('lets the demo mechanic log in and see all seeded repairs', async () => {
    await seedDatabase();

    const res = await request(app)
      .get('/api/repairs')
      .set(await login('mechanic'));

    expect(res.status).toBe(200);
    expect(res.body.repairs).toHaveLength(22);
  });

  it('lets the demo customer log in and see only their own repairs', async () => {
    await seedDatabase();

    const res = await request(app)
      .get('/api/me/repairs')
      .set(await login('customer'));

    expect(res.status).toBe(200);
    expect(res.body.repairs.length).toBeGreaterThan(0);
    expect(res.body.repairs.length).toBeLessThan(22);
  });

  it('continues repair numbers after the seeded ones', async () => {
    await seedDatabase();
    const headers = await login('mechanic');
    const [vehicle] = (await request(app).get('/api/vehicles').set(headers)).body.vehicles;

    const res = await request(app).post('/api/repairs').set(headers).send({
      vehicle: vehicle.id,
      category: 'Oil',
      description: 'Oil change',
      estimatedCost: 80,
      dateReceived: '2026-12-13',
      expectedCompletionDate: '2026-12-14',
    });

    expect(res.status).toBe(201);
    expect(res.body.repair.repairNumber).toBe('WO-0023');
  });
});
