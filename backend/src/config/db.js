import mongoose from 'mongoose';

// Strip `$`-prefixed keys from query filters to block operator injection.
mongoose.set('sanitizeFilter', true);

// The app's database. Atlas hands out connection strings like "…mongodb.net/?retryWrites=…"
// with no database name, and MongoDB would then silently use an empty "test" database.
const DEFAULT_DB_NAME = 'autotrack';

// True when the string has a database name after the host list, as in "…/autotrack?…".
// Hosts are everything up to the first "/" or "?" after "://".
function namesDatabase(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/?]*\/([^?]*)/.exec(uri);
  return Boolean(match?.[1]);
}

export async function connectDb(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set');
  }
  if (namesDatabase(uri)) {
    await mongoose.connect(uri);
  } else {
    await mongoose.connect(uri, { dbName: DEFAULT_DB_NAME });
  }
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

// For serverless hosting (Vercel), where one process serves many requests after a cold start:
// connect on the first request, share that attempt with concurrent requests, and reuse it.
// A failed attempt is forgotten so the next request tries again.
let connecting = null;

export function connectDbOnce(uri) {
  connecting ??= connectDb(uri).catch((err) => {
    connecting = null;
    throw err;
  });
  return connecting;
}

export function resetDbConnectionForTests() {
  connecting = null;
}
