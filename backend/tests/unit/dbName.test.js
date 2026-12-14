import { jest } from '@jest/globals';

// The app's data lives in the "autotrack" database. A connection string without a database
// name (Atlas gives "…mongodb.net/?…") would silently use an empty "test" database, which is
// what broke logins on the first Vercel deploy. connectDb defaults the name in that case.
const connect = jest.fn();
jest.unstable_mockModule('mongoose', () => ({
  default: { set: jest.fn(), connect, disconnect: jest.fn() },
}));

const { connectDb } = await import('../../src/config/db.js');

beforeEach(() => {
  connect.mockReset().mockResolvedValue(undefined);
});

describe('connectDb database name', () => {
  it.each([
    ['an Atlas SRV string with "/?"', 'mongodb+srv://u:p@cluster0.x.mongodb.net/?retryWrites=true'],
    ['an SRV string with no path', 'mongodb+srv://u:p@cluster0.x.mongodb.net'],
    ['a multi-host string with "/?"', 'mongodb://u:p@a.x.net:27017,b.x.net:27017/?tls=true'],
    ['a local string ending in "/"', 'mongodb://127.0.0.1:50000/'],
  ])('uses the autotrack database for %s', async (_name, uri) => {
    await connectDb(uri);

    expect(connect).toHaveBeenCalledWith(uri, { dbName: 'autotrack' });
  });

  it.each([
    ['an SRV string', 'mongodb+srv://u:p@cluster0.x.mongodb.net/autotrack?retryWrites=true'],
    ['a multi-host string', 'mongodb://a.x.net:27017,b.x.net:27017/autotrack-e2e?tls=true'],
    ['a local string', 'mongodb://localhost:27017/autotrack'],
  ])('keeps the database named in %s', async (_name, uri) => {
    await connectDb(uri);

    expect(connect).toHaveBeenCalledWith(uri);
  });
});
