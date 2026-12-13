import request from 'supertest';
import { createApp } from '../../src/app.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { connectTestDb, clearTestDb, closeTestDb } from '../helpers/testDb.js';
import { authHeader, createCustomer, createMechanic } from '../helpers/fixtures.js';

// A token stays signed after its account is deleted; the API must still refuse it (401).
let app;
let alex;
let casey;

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
});
afterEach(clearTestDb);
afterAll(closeTestDb);

// One route from every mechanic-only router, so none can skip the check.
const MECHANIC_ROUTES = ['/api/mechanics', '/api/customers', '/api/vehicles', '/api/repairs'];

describe('a deleted mechanic', () => {
  it.each(MECHANIC_ROUTES)('cannot use their token on GET %s', async (path) => {
    const deleted = await request(app).delete(`/api/mechanics/${casey._id}`).set(authHeader(alex));
    expect(deleted.status).toBe(204);

    const res = await request(app).get(path).set(authHeader(casey));

    expect(res.status).toBe(401);
  });

  it('still works for a mechanic whose account exists', async () => {
    const res = await request(app).get('/api/mechanics').set(authHeader(casey));

    expect(res.status).toBe(200);
  });
});

describe('a deleted customer', () => {
  it.each(['/api/me/vehicles', '/api/me/repairs'])(
    'cannot use their token on GET %s',
    async (path) => {
      const jordan = await createCustomer();
      const deleted = await request(app)
        .delete(`/api/customers/${jordan._id}`)
        .set(authHeader(alex));
      expect(deleted.status).toBe(204);

      const res = await request(app).get(path).set(authHeader(jordan));

      expect(res.status).toBe(401);
    },
  );
});

describe('a token for an account that never existed', () => {
  it.each([
    ['an unknown mechanic id', { sub: '64b7f0c2a1b2c3d4e5f60718', role: 'mechanic' }],
    // A customer's id with the mechanic role must not pass as a mechanic.
    ['a customer id claiming the mechanic role', null],
    ['a non-ObjectId subject', { sub: 'not-an-id', role: 'mechanic' }],
    ['an unknown role', { sub: '64b7f0c2a1b2c3d4e5f60718', role: 'admin' }],
  ])('is refused with 401: %s', async (_name, claims) => {
    const payload = claims ?? { sub: (await createCustomer())._id.toString(), role: 'mechanic' };
    const token = signAccessToken(payload);

    const res = await request(app).get('/api/mechanics').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });
});
