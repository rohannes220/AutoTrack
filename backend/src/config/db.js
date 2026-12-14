import mongoose from 'mongoose';

// Strip `$`-prefixed keys from query filters to block operator injection.
mongoose.set('sanitizeFilter', true);

export async function connectDb(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set');
  }
  await mongoose.connect(uri);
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
