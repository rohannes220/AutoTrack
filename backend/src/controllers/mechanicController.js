import { listMechanicsWithActiveRepairs } from '../services/mechanicService.js';

export async function list(req, res) {
  const mechanics = await listMechanicsWithActiveRepairs();
  res.json({ mechanics });
}
