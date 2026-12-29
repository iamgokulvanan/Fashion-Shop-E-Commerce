import { Router } from 'express';
import { body } from 'express-validator';
import * as couponController from '../controllers/couponController';
import { requireRole, verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.get('/active', couponController.listActiveCoupons);

router.post(
  '/validate',
  verifyToken,
  [body('code').trim().isLength({ min: 2, max: 40 }).withMessage('Coupon code is required.')],
  validateRequest,
  couponController.applyCoupon
);

router.get('/', verifyToken, requireRole('admin'), couponController.adminListCoupons);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  [
    body('code').trim().isLength({ min: 3, max: 40 }).withMessage('Code must be 3-40 characters.'),
    body('discountType').isIn(['percentage', 'fixed']).withMessage('Type must be percentage or fixed.'),
    body('discountValue').isFloat({ gt: 0 }).withMessage('Discount value must be greater than 0.'),
  ],
  validateRequest,
  couponController.adminCreateCoupon
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  [body('active').isBoolean()],
  validateRequest,
  couponController.adminToggleCoupon
);

router.delete('/:id', verifyToken, requireRole('admin'), couponController.adminDeleteCoupon);

export default router;
