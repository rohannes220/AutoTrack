import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { Counter } from '../models/Counter.js';
import { Customer } from '../models/Customer.js';
import { Mechanic } from '../models/Mechanic.js';
import { Repair } from '../models/Repair.js';
import { Vehicle } from '../models/Vehicle.js';
import { DEMO_LOGINS, buildSeedData } from './seedData.js';

// Same cost factor as customerService, so login timing is the same for every account.
const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;

async function hashAccounts(accounts) {
  return Promise.all(
    accounts.map(async ({ password, ...account }) => ({
      ...account,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    })),
  );
}

// Deletes all AutoTrack data on the current connection and inserts the demo data set.
// The repair-number counter is set past the seeded repairs, so new ones continue the sequence.
/** @param {{ now?: Date }} [options] */
export async function seedDatabase({ now } = {}) {
  const data = buildSeedData({ now });

  /** @type {mongoose.Model<any>[]} */
  const models = [Repair, Vehicle, Customer, Mechanic, Counter];
  await Promise.all(models.map((M) => M.deleteMany({})));
  await mongoose.syncIndexes();

  await Mechanic.insertMany(await hashAccounts(data.mechanics));
  await Customer.insertMany(await hashAccounts(data.customers));
  await Vehicle.insertMany(data.vehicles);
  await Repair.insertMany(data.repairs);
  await Counter.create({ _id: 'repairNumber', seq: data.lastRepairNumber });

  return {
    mechanics: data.mechanics.length,
    customers: data.customers.length,
    vehicles: data.vehicles.length,
    repairs: data.repairs.length,
  };
}

// `npm run seed`: connects with MONGODB_URI from backend/.env and replaces its data.
async function main() {
  if (env.nodeEnv === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed with NODE_ENV=production (pass --force to override)');
  }
  await connectDb(env.mongoUri);
  try {
    const counts = await seedDatabase();
    // The database name comes from the open connection: connection strings with several
    // hosts (mongodb://a:27017,b:27017/...) are not valid URLs, so the URI is not parsed here.
    console.log(`Seeded ${mongoose.connection.name || 'database'}:`, counts);
    console.log('Demo logins:');
    console.log(`  Mechanic  ${DEMO_LOGINS.mechanic.email} / ${DEMO_LOGINS.mechanic.password}`);
    console.log(`  Customer  ${DEMO_LOGINS.customer.email} / ${DEMO_LOGINS.customer.password}`);
    console.log('  Other seeded accounts use the password autotrack-demo-1');
  } finally {
    await disconnectDb();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  });
}
