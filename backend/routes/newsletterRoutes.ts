import { Router } from 'express';
import { body } from 'express-validator';
import { subscribeNewsletter } from '../controllers/newsletterController';
import { authLimiter } from '../middleware/rateLimiter';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.post(
  '/subscribe',
  authLimiter,
  [body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.')],
  validateRequest,
  subscribeNewsletter
);

export default router;
