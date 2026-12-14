import {
  createMechanic,
  deleteMechanic,
  listMechanicsWithActiveRepairs,
  updateMechanic,
} from '../services/mechanicService.js';
import { listMechanicRepairs } from '../services/repairService.js';

export async function list(req, res) {
  const mechanics = await listMechanicsWithActiveRepairs();
  res.json({ mechanics });
}

export async function repairs(req, res) {
  res.json(await listMechanicRepairs(req.params.mechanicId));
}

export async function create(req, res) {
  const mechanic = await createMechanic(req.body);
  res.status(201).json({ mechanic });
}

export async function update(req, res) {
  const mechanic = await updateMechanic(req.params.mechanicId, req.body);
  res.json({ mechanic });
}

export async function remove(req, res) {
  await deleteMechanic(req.params.mechanicId, req.user.id);
  res.status(204).end();
}
