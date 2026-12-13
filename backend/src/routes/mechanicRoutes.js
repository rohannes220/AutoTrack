import { Router } from 'express';
import { list, repairs } from '../controllers/mechanicController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('mechanic'));

router.get('/', list);
router.get('/:mechanicId/repairs', repairs);

export default router;
