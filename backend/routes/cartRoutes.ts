import type { Response } from 'express';
import { Router } from 'express';
import { body } from 'express-validator';
import * as cartController from '../controllers/cartController';
import type { AuthenticatedRequest } from '../middleware/auth';
import { verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(verifyToken);

router.get('/', cartController.getCart);

router.post(
  ['/', '/add'],
  [
    body('productId').trim().notEmpty().withMessage('Product ID is required.'),
    body('quantity').optional().isInt({ min: 1, max: 20 }).withMessage('Quantity must be between 1 and 20.'),
  ],
  validateRequest,
  cartController.addToCart
);

router.put(
  '/update',
  [
    body('productId').trim().notEmpty().withMessage('Product ID is required.'),
    body('quantity').isInt({ min: 0, max: 20 }).withMessage('Quantity must be between 0 and 20.'),
  ],
  validateRequest,
  cartController.updateCartItem
);

router.put(
  '/:productId',
  [body('quantity').isInt({ min: 0, max: 20 }).withMessage('Quantity must be between 0 and 20.')],
  validateRequest,
  (req: AuthenticatedRequest, res: Response) => {
    req.body.productId = req.params.productId;
    return cartController.updateCartItem(req, res);
  }
);

router.delete('/clear', cartController.clearCart);
router.delete(['/remove/:productId', '/:productId'], cartController.removeCartItem);

export default router;
