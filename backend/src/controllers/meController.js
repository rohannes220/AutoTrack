import { getCustomerRepair, listCustomerRepairs } from '../services/repairService.js';
import { getCustomerVehicle, listCustomerVehicles } from '../services/vehicleService.js';

// Ownership always comes from the verified token (req.user), never from the request.
export async function listMyVehicles(req, res) {
  const vehicles = await listCustomerVehicles(req.user.id);
  res.json({ vehicles });
}

export async function getMyVehicle(req, res) {
  const vehicle = await getCustomerVehicle(req.user.id, req.params.vehicleId);
  res.json({ vehicle });
}

export async function listMyRepairs(req, res) {
  const repairs = await listCustomerRepairs(req.user.id);
  res.json({ repairs });
}

export async function getMyRepair(req, res) {
  const repair = await getCustomerRepair(req.user.id, req.params.repairId);
  res.json({ repair });
}
