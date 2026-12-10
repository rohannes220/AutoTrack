import mongoose from 'mongoose';
import { REPAIR_CATEGORIES, REPAIR_STATUSES } from '../services/repairRules.js';

const { ObjectId } = mongoose.Schema.Types;

// A repair job on a vehicle. `customer` is always the vehicle's owner when the repair is created.
// `mechanic` is optional: null means the repair is unassigned (PRD US-05).
const repairSchema = new mongoose.Schema(
  {
    repairNumber: { type: String, required: true, unique: true },
    vehicle: { type: ObjectId, ref: 'Vehicle', required: true, index: true },
    customer: { type: ObjectId, ref: 'Customer', required: true, index: true },
    mechanic: { type: ObjectId, ref: 'Mechanic', default: null, index: true },
    category: { type: String, required: true, enum: REPAIR_CATEGORIES },
    description: { type: String, required: true, trim: true },
    estimatedCost: { type: Number, required: true, min: 0 },
    status: { type: String, required: true, enum: REPAIR_STATUSES, default: 'Pending' },
    dateReceived: { type: Date, required: true },
    expectedCompletionDate: { type: Date, required: true },
    notes: { type: String, trim: true, default: '' },
  },
  // Optimistic concurrency stops two simultaneous updates from bypassing the status rules.
  { timestamps: true, optimisticConcurrency: true },
);

export const Repair = mongoose.model('Repair', repairSchema);
