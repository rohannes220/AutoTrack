import { Router } from 'express';
import { create, list, remove, update } from '../controllers/repairController.js';
import { requireAccount, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Every repair management route is mechanic-only.
router.use(requireAuth, requireAccount, requireRole('mechanic'));

router.post('/', create);
router.get('/', list);
router.patch('/:repairId', update);
router.delete('/:repairId', remove);

export default router;
