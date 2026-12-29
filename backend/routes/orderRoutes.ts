import { Router } from 'express';
import { body } from 'express-validator';
import * as orderController from '../controllers/orderController';
import { requireRole, verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(verifyToken);

router.post(
  '/',
  [
    body('shippingAddress.fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('shippingAddress.phone').trim().isLength({ min: 6, max: 24 }).withMessage('Valid phone number is required.'),
    body('shippingAddress.street').trim().isLength({ min: 4, max: 200 }).withMessage('Street address is required.'),
    body('shippingAddress.city').trim().isLength({ min: 2, max: 80 }).withMessage('City is required.'),
    body('shippingAddress.state').trim().isLength({ min: 2, max: 80 }).withMessage('State is required.'),
    body('shippingAddress.postalCode').trim().isLength({ min: 4, max: 16 }).withMessage('Postal code is required.'),
    body('paymentMethod').isIn(['razorpay', 'cod']).withMessage('Payment method must be razorpay or cod.'),
    body('couponCode').optional({ nullable: true }).trim().isLength({ max: 40 }),
  ],
  validateRequest,
  orderController.createOrder
);

router.get('/my-orders', orderController.getMyOrders);
router.get('/', requireRole('admin'), orderController.listAllOrders);
router.get('/:id', orderController.getOrderById);
router.put('/:id/status', requireRole('admin'), orderController.updateOrderStatus);
router.put('/:id/cancel', orderController.cancelOrder);

export default router;
