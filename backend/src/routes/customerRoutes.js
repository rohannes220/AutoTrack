import { Router } from 'express';
import { create, list, remove, show, update } from '../controllers/customerController.js';
import { requireAccount, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Customer records are managed by mechanics only (PRD US-03).
router.use(requireAuth, requireAccount, requireRole('mechanic'));

router.post('/', create);
router.get('/', list);
router.get('/:customerId', show);
router.patch('/:customerId', update);
router.delete('/:customerId', remove);

export default router;
