import { Router } from 'express';
import { create, list, remove, repairs, update } from '../controllers/mechanicController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('mechanic'));

router.post('/', create);
router.get('/', list);
router.patch('/:mechanicId', update);
router.delete('/:mechanicId', remove);
router.get('/:mechanicId/repairs', repairs);

export default router;
