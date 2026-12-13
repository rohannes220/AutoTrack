// Starts the API for Playwright against a throwaway in-memory MongoDB seeded with the demo
// data, so E2E tests never touch a real database (CLAUDE.md). Used by playwright.config.js.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri('autotrack-e2e');
process.env.JWT_SECRET ??= 'e2e-only-jwt-secret';
process.env.PORT = process.env.E2E_API_PORT ?? '3101';

// Imported after the environment is set, because env.js reads it on import.
const { connectDb } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { seedDatabase } = await import('../src/seed/seed.js');

await connectDb(process.env.MONGODB_URI);
const counts = await seedDatabase();
createApp().listen(Number(process.env.PORT), () => {
  console.log(`E2E API on port ${process.env.PORT} with in-memory MongoDB, seeded:`, counts);
});

async function shutdown() {
  await mongod.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
