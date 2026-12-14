import { Router } from 'express';
import {
  getMyRepair,
  getMyVehicle,
  listMyRepairs,
  listMyVehicles,
} from '../controllers/meController.js';
import { requireAccount, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Read-only routes for the authenticated customer's own data.
router.use(requireAuth, requireAccount, requireRole('customer'));

router.get('/vehicles', listMyVehicles);
router.get('/vehicles/:vehicleId', getMyVehicle);
router.get('/repairs', listMyRepairs);
router.get('/repairs/:repairId', getMyRepair);

export default router;
