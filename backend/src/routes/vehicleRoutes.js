import { Router } from 'express';
import { create, list, update } from '../controllers/vehicleController.js';
import { requireAccount, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Every vehicle management route is mechanic-only.
router.use(requireAuth, requireAccount, requireRole('mechanic'));

router.post('/', create);
router.get('/', list);
router.patch('/:vehicleId', update);

export default router;
