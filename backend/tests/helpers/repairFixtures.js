import mongoose from 'mongoose';

let sequence = 9000;

// Inserts a repair directly into the collection, so fixtures don't depend on the code under test.
// `vehicle` must be a vehicle fixture; the customer defaults to the vehicle's owner.
export async function insertRepair(vehicle, overrides = {}) {
  sequence += 1;
  const doc = {
    repairNumber: `WO-${sequence}`,
    vehicle: vehicle._id,
    customer: vehicle.owner,
    mechanic: null,
    category: 'Oil',
    description: 'Oil and filter change',
    estimatedCost: 89.99,
    status: 'Pending',
    dateReceived: new Date('2026-12-01T00:00:00.000Z'),
    expectedCompletionDate: new Date('2026-12-03T00:00:00.000Z'),
    notes: '',
    ...overrides,
  };
  const { insertedId } = await mongoose.connection.collection('repairs').insertOne(doc);
  return { ...doc, _id: insertedId };
}
