import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { updateOrderStatus } from './orderController';

export async function getDashboardStats(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const [orders, products, users] = await Promise.all([
    storeService.listOrders(),
    storeService.listProducts(),
    storeService.listUsers(),
  ]);

  const nonCancelled = orders.filter((o) => o.orderStatus !== 'cancelled');
  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalSales = nonCancelled.reduce(
    (sum, o) => sum + o.products.reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );

  sendSuccess(res, 200, 'Admin dashboard stats loaded.', {
    totalSales,
    totalRevenue,
    totalProducts: products.length,
    totalUsers: users.length,
    totalOrders: orders.length,
    lowStockCount: products.filter((p) => p.stock <= 10).length,
    recentOrders: orders.slice(0, 8),
  });
}

export async function getAdminUsers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Users loaded.', await storeService.listUsers());
}

export async function getAdminOrders(_req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Orders loaded.', await storeService.listOrders());
}

export async function getAdminProducts(_req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Products loaded.', await storeService.listProducts());
}

export async function deleteAdminUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const targetId = req.params.id;
  if (req.user && req.user.id === targetId) {
    sendError(res, 400, 'Administrators cannot delete their own active account.');
    return;
  }
  const deleted = await storeService.deleteUser(targetId);
  if (!deleted) {
    sendError(res, 404, 'User not found.');
    return;
  }
  sendSuccess(res, 200, 'User removed successfully.');
}

export { updateOrderStatus as updateAdminOrderStatus };
