import { Router } from 'express';
import { body } from 'express-validator';
import * as wishlistController from '../controllers/wishlistController';
import { verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(verifyToken);

router.get('/', wishlistController.getWishlist);

router.post(
  ['/', '/add'],
  [body('productId').trim().notEmpty().withMessage('Product ID is required.')],
  validateRequest,
  wishlistController.addToWishlist
);

router.delete(['/remove/:productId', '/:productId'], wishlistController.removeFromWishlist);

export default router;
