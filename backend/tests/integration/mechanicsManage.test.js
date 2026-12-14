import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic, createVehicle } from '../helpers/fixtures.js';
import { insertRepair } from '../helpers/repairFixtures.js';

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

describe('PATCH /api/mechanics/:mechanicId', () => {
  const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';
  let casey;

  beforeEach(async () => {
    casey = await createMechanic({
      name: 'Casey Brooks',
      position: 'Apprentice',
      email: 'casey.brooks@autotrack.test',
    });
  });

  function patch(id, body, user = alex) {
    return request(app).patch(`${MECHANICS_PATH}/${id}`).set(authHeader(user)).send(body);
  }

  it("updates another mechanic's name, position and email", async () => {
    const res = await patch(casey._id, {
      name: 'Casey Brooks-Lane',
      position: 'Technician',
      email: 'Casey.Lane@AutoTrack.test',
    });

    expect(res.status).toBe(200);
    expect(res.body.mechanic).toEqual({
      id: casey._id.toString(),
      name: 'Casey Brooks-Lane',
      position: 'Technician',
      email: 'casey.lane@autotrack.test',
    });
    const stored = await storedMechanic('casey.lane@autotrack.test');
    expect(stored.position).toBe('Technician');
    expect(stored.passwordHash).toBe(casey.passwordHash);
  });

  it('changes only the fields supplied', async () => {
    const res = await patch(casey._id, { position: 'Technician' });

    expect(res.status).toBe(200);
    expect(res.body.mechanic).toMatchObject({
      name: 'Casey Brooks',
      position: 'Technician',
      email: 'casey.brooks@autotrack.test',
    });
  });

  it('rejects an email another mechanic already uses with 409', async () => {
    const res = await patch(casey._id, { email: 'alex.rivera@autotrack.test' });

    expect(res.status).toBe(409);
    expect((await storedMechanic('casey.brooks@autotrack.test')).name).toBe('Casey Brooks');
  });

  it.each([
    ['an unknown field', { nickname: 'C' }],
    ['a role change', { role: 'customer' }],
    ['a passwordHash change', { passwordHash: 'x' }],
    ['a temporaryPassword', { temporaryPassword: 'new-password-1' }],
    ['an operator key', { $set: { name: 'x' } }],
    ['a blank name', { name: '' }],
    ['an invalid email', { email: 'nope' }],
    ['an empty body', {}],
  ])('rejects %s with 400', async (_name, body) => {
    const res = await patch(casey._id, body);

    expect(res.status).toBe(400);
    const stored = await storedMechanic('casey.brooks@autotrack.test');
    expect(stored).toMatchObject({ name: 'Casey Brooks', role: 'mechanic' });
  });

  it.each([
    ['an unknown id', UNKNOWN_ID],
    ['a malformed id', 'not-an-id'],
  ])('returns 404 for %s', async (_name, id) => {
    const res = await patch(id, { name: 'Nobody' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Mechanic not found' } });
  });
});

describe('DELETE /api/mechanics/:mechanicId', () => {
  const UNKNOWN_ID = '64b7f0c2a1b2c3d4e5f60718';
  let casey;

  beforeEach(async () => {
    casey = await createMechanic({
      name: 'Casey Brooks',
      position: 'Apprentice',
      email: 'casey.brooks@autotrack.test',
    });
  });

  function remove(id, user = alex) {
    return request(app).delete(`${MECHANICS_PATH}/${id}`).set(authHeader(user));
  }

  it('deletes a mechanic who is assigned to no repair', async () => {
    const customer = await createCustomer();
    const vehicle = await createVehicle(customer);
    await insertRepair(vehicle, { mechanic: alex._id });
    await insertRepair(vehicle, { mechanic: null });

    const res = await remove(casey._id);

    expect(res.status).toBe(204);
    expect(await storedMechanic('casey.brooks@autotrack.test')).toBeNull();
  });

  it.each(['Pending', 'In Progress', 'Completed'])(
    'refuses with 409 while the mechanic is assigned to a %s repair',
    async (status) => {
      const customer = await createCustomer();
      const vehicle = await createVehicle(customer);
      await insertRepair(vehicle, { mechanic: casey._id, status });

      const res = await remove(casey._id);

      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/reassign their repairs first/);
      expect(await storedMechanic('casey.brooks@autotrack.test')).not.toBeNull();
    },
  );

  it.each([
    ['an unknown id', UNKNOWN_ID],
    ['a malformed id', 'not-an-id'],
  ])('returns 404 for %s', async (_name, id) => {
    const res = await remove(id);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Mechanic not found' } });
  });
});

describe('DELETE /api/mechanics/:mechanicId on your own account', () => {
  it('refuses with 400 and keeps the account', async () => {
    const res = await request(app).delete(`${MECHANICS_PATH}/${alex._id}`).set(authHeader(alex));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/your own account/);
    expect(await storedMechanic('alex.rivera@autotrack.test')).not.toBeNull();
  });

  it('refuses even when the id is written in uppercase', async () => {
    const res = await request(app)
      .delete(`${MECHANICS_PATH}/${alex._id.toString().toUpperCase()}`)
      .set(authHeader(alex));

    expect(res.status).toBe(400);
    expect(await storedMechanic('alex.rivera@autotrack.test')).not.toBeNull();
  });
});

describe('access to mechanic account management', () => {
  const ROUTES = [
    ['POST', () => request(app).post(MECHANICS_PATH).send(NEW_MECHANIC)],
    ['PATCH', () => request(app).patch(`${MECHANICS_PATH}/${alex._id}`).send({ name: 'X' })],
    ['DELETE', () => request(app).delete(`${MECHANICS_PATH}/${alex._id}`)],
  ];

  it.each(ROUTES)('%s returns 403 for a customer and changes nothing', async (_method, send) => {
    const customer = await createCustomer();

    const res = await send().set(authHeader(customer));

    expect(res.status).toBe(403);
    expect(await storedMechanic('alex.rivera@autotrack.test')).toMatchObject({
      name: 'Alex Rivera',
    });
    expect(await storedMechanic('casey.brooks@autotrack.test')).toBeNull();
  });

  it.each(ROUTES)('%s returns 401 without a token', async (_method, send) => {
    const res = await send();

    expect(res.status).toBe(401);
    expect(await storedMechanic('alex.rivera@autotrack.test')).not.toBeNull();
  });

  it('never returns passwordHash from create or edit', async () => {
    const created = await request(app)
      .post(MECHANICS_PATH)
      .set(authHeader(alex))
      .send(NEW_MECHANIC);
    const edited = await request(app)
      .patch(`${MECHANICS_PATH}/${created.body.mechanic.id}`)
      .set(authHeader(alex))
      .send({ position: 'Technician' });

    for (const res of [created, edited]) {
      expect(res.status).toBeLessThan(300);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$|temporary-pass/);
    }
  });
});
