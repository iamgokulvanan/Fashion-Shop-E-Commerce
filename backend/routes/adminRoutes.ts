import { Router } from 'express';
import { body } from 'express-validator';
import * as adminController from '../controllers/adminController';
import { requireRole, verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(verifyToken, requireRole('admin'));

router.get('/dashboard', adminController.getDashboardStats);
router.get('/users', adminController.getAdminUsers);
router.get('/customers', adminController.getAdminUsers);
router.get('/customers/:id/orders', adminController.getCustomerOrders);
router.patch(
  '/customers/:id/status',
  [body('isBlocked').isBoolean()],
  validateRequest,
  adminController.toggleCustomerBlocked
);
router.get('/orders', adminController.getAdminOrders);
router.get('/products', adminController.getAdminProducts);
router.patch(
  '/products/:id/stock',
  [body('stock').isInt({ min: 0 }).withMessage('Stock must be 0 or greater.')],
  validateRequest,
  adminController.updateProductStock
);
router.put('/orders/:id/status', adminController.updateAdminOrderStatus);
router.delete('/users/:id', adminController.deleteAdminUser);
router.get('/reports/:type', adminController.exportReportCsv);

export default router;
