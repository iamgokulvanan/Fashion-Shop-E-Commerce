import { Router } from 'express';
import { body } from 'express-validator';
import * as authController from '../controllers/authController';
import { verifyToken } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters.'),
    body('email').trim().isEmail().toLowerCase().withMessage('Please provide a valid email address.'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.'),
    body('phone').optional().trim().isLength({ max: 24 }),
    body('address').optional().trim().isLength({ max: 300 }),
  ],
  validateRequest,
  authController.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().toLowerCase().withMessage('Please provide a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validateRequest,
  authController.login
);

router.post('/logout', authController.logout);

router.get('/me', verifyToken, authController.getProfile);
router.get('/profile', verifyToken, authController.getProfile);

router.put(
  '/profile',
  verifyToken,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('phone').optional().trim().isLength({ max: 24 }),
    body('address').optional().trim().isLength({ max: 300 }),
  ],
  validateRequest,
  authController.updateProfile
);

router.put(
  '/change-password',
  verifyToken,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters long.'),
  ],
  validateRequest,
  authController.changePassword
);

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').trim().isEmail().toLowerCase().withMessage('Please provide a valid email address.')],
  validateRequest,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').trim().notEmpty().withMessage('Reset token is required.'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters long.'),
  ],
  validateRequest,
  authController.resetPassword
);

router.get('/admin/status', authController.getAdminSetupStatus);

router.post(
  '/admin/setup',
  authLimiter,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('email').trim().isEmail().toLowerCase().withMessage('Please provide a valid admin email.'),
    body('password').isLength({ min: 8 }).withMessage('Admin password must be at least 8 characters.'),
  ],
  validateRequest,
  authController.setupInitialAdmin
);

export default router;
