import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { updateOrderStatus } from './orderController';

export async function getDashboardStats(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const [orders, products, users, coupons] = await Promise.all([
    storeService.listOrders(),
    storeService.listProducts(),
    storeService.listUsers(),
    storeService.listCoupons(),
  ]);

  const nonCancelled = orders.filter((o) => o.orderStatus !== 'cancelled');
  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const pendingOrders = orders.filter(
    (o) => o.orderStatus === 'pending' || o.orderStatus === 'confirmed' || o.orderStatus === 'processing'
  ).length;
  const deliveredOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalSales = nonCancelled.reduce(
    (sum, o) => sum + o.products.reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );

  // Build 6-month revenue series for analytics chart
  const now = new Date();
  const monthlyMap = new Map<string, { label: string; revenue: number; orders: number }>();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short' });
    monthlyMap.set(key, { label, revenue: 0, orders: 0 });
  }
  for (const order of nonCancelled) {
    const d = new Date(order.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthlyMap.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (order.paymentStatus === 'paid' || order.orderStatus === 'delivered') {
        bucket.revenue += order.totalAmount;
      }
    }
  }

  sendSuccess(res, 200, 'Admin dashboard stats loaded.', {
    totalSales,
    totalRevenue,
    totalProducts: products.length,
    totalUsers: users.length,
    totalOrders: orders.length,
    pendingOrders,
    deliveredOrders,
    activeCoupons: coupons.filter((c) => c.active).length,
    lowStockCount: products.filter((p) => p.stock <= 10).length,
    monthlyRevenue: Array.from(monthlyMap.values()),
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
