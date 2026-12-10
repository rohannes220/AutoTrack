import { createRepair, listRepairs } from '../services/repairService.js';

export async function create(req, res) {
  const repair = await createRepair(req.body);
  res.status(201).json({ repair });
}

export async function list(req, res) {
  const repairs = await listRepairs(req.query);
  res.json({ repairs });
}
