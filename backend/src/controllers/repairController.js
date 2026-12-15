import {
  createRepair,
  deleteRepair,
  listRepairs,
  updateRepair,
} from '../services/repairService.js';

export async function create(req, res) {
  const repair = await createRepair(req.body);
  res.status(201).json({ repair });
}

export async function list(req, res) {
  const repairs = await listRepairs(req.query);
  res.json({ repairs });
}

export async function update(req, res) {
  const repair = await updateRepair(req.params.repairId, req.body);
  res.json({ repair });
}

export async function remove(req, res) {
  await deleteRepair(req.params.repairId);
  res.status(204).end();
}
