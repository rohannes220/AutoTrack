import { Router } from 'express';
import { create, list } from '../controllers/customerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Customer records are managed by mechanics only (PRD US-03).
router.use(requireAuth, requireRole('mechanic'));

router.post('/', create);
router.get('/', list);

export default router;
