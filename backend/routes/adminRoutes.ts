import { Router } from 'express';
import * as adminController from '../controllers/adminController';
import { requireRole, verifyToken } from '../middleware/auth';

const router = Router();

router.use(verifyToken, requireRole('admin'));

router.get('/dashboard', adminController.getDashboardStats);
router.get('/users', adminController.getAdminUsers);
router.get('/customers', adminController.getAdminUsers);
router.get('/orders', adminController.getAdminOrders);
router.get('/products', adminController.getAdminProducts);
router.put('/orders/:id/status', adminController.updateAdminOrderStatus);
router.delete('/users/:id', adminController.deleteAdminUser);

export default router;
