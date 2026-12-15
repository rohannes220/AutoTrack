import { jest } from '@jest/globals';

// Vercel runs the API as a function: each cold start must connect to MongoDB once and reuse
// the connection for later requests, and a failed connection must be retried next time.
const connect = jest.fn();
jest.unstable_mockModule('mongoose', () => ({
  default: { set: jest.fn(), connect, disconnect: jest.fn() },
}));

const { connectDbOnce, resetDbConnectionForTests } = await import('../../src/config/db.js');
const { createServerlessHandler } = await import('../../src/serverless.js');

function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: '' };
  res.setHeader = (name, value) => {
    res.headers[name.toLowerCase()] = value;
  };
  res.end = (body = '') => {
    res.body = body;
  };
  return res;
}

beforeEach(() => {
  connect.mockReset().mockResolvedValue(undefined);
  resetDbConnectionForTests();
});

describe('connectDbOnce', () => {
  it('connects once and reuses the connection for later calls', async () => {
    await connectDbOnce('mongodb://example/autotrack');
    await connectDbOnce('mongodb://example/autotrack');

    expect(connect).toHaveBeenCalledTimes(1);
    expect(connect).toHaveBeenCalledWith('mongodb://example/autotrack');
  });

  it('shares one connection attempt between concurrent calls', async () => {
    await Promise.all([connectDbOnce('mongodb://x/a'), connectDbOnce('mongodb://x/a')]);

    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failed connection', async () => {
    connect.mockRejectedValueOnce(new Error('cluster unreachable'));

    await expect(connectDbOnce('mongodb://x/a')).rejects.toThrow('cluster unreachable');
    await connectDbOnce('mongodb://x/a');

    expect(connect).toHaveBeenCalledTimes(2);
  });

  it('refuses to connect without a URI', async () => {
    await expect(connectDbOnce(undefined)).rejects.toThrow('MONGODB_URI is not set');
    expect(connect).not.toHaveBeenCalled();
  });
});

describe('createServerlessHandler', () => {
  it('connects, then passes the request to the Express app', async () => {
    const app = jest.fn((req, res) => res.end('ok'));
    const handler = createServerlessHandler({ app, mongoUri: 'mongodb://x/a' });
    const req = { url: '/api/health' };
    const res = fakeRes();

    await handler(req, res);
    await handler(req, fakeRes());

    expect(connect).toHaveBeenCalledTimes(1);
    expect(app).toHaveBeenCalledTimes(2);
    expect(app).toHaveBeenCalledWith(req, res);
    expect(res.body).toBe('ok');
  });

  it('answers 503 with a JSON error, without details, when the database is unreachable', async () => {
    connect.mockRejectedValueOnce(new Error('bad auth: secret details'));
    const app = jest.fn();
    const handler = createServerlessHandler({ app, mongoUri: 'mongodb://x/a' });
    const res = fakeRes();
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    await handler({ url: '/api/repairs' }, res);

    expect(app).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(503);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(JSON.parse(res.body)).toEqual({ error: { message: 'Service unavailable' } });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
