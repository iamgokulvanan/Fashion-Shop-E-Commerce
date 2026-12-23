import { Router } from 'express';
import { body } from 'express-validator';
import * as paymentController from '../controllers/paymentController';
import { verifyToken } from '../middleware/auth';
import { paymentLimiter } from '../middleware/rateLimiter';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.post('/webhook', paymentController.handleRazorpayWebhook);

router.post(
  '/create-order',
  paymentLimiter,
  verifyToken,
  [body('orderId').trim().notEmpty().withMessage('Order ID is required.')],
  validateRequest,
  paymentController.initiateRazorpayPayment
);

router.post(
  '/verify',
  paymentLimiter,
  verifyToken,
  [
    body('orderId').trim().notEmpty().withMessage('Order ID is required.'),
    body('razorpayOrderId').trim().notEmpty().withMessage('Razorpay order ID is required.'),
    body('razorpayPaymentId').trim().notEmpty().withMessage('Razorpay payment ID is required.'),
    body('razorpaySignature').trim().notEmpty().withMessage('Razorpay signature is required.'),
  ],
  validateRequest,
  paymentController.verifyRazorpayPayment
);

router.post(
  '/failed',
  paymentLimiter,
  verifyToken,
  [body('orderId').trim().notEmpty().withMessage('Order ID is required.')],
  validateRequest,
  paymentController.markPaymentFailed
);

export default router;
