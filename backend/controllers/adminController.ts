import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { updateOrderStatus } from './orderController';

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export async function getDashboardStats(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const [orders, products, users, coupons] = await Promise.all([
    storeService.listOrders(),
    storeService.listProducts(),
    storeService.listUsers(),
    storeService.listCoupons(),
  ]);

  const nonCancelled = orders.filter(
    (o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'returned'
  );
  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const pendingOrders = orders.filter(
    (o) =>
      o.orderStatus === 'pending' ||
      o.orderStatus === 'confirmed' ||
      o.orderStatus === 'processing'
  ).length;
  const deliveredOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
  const cancelledOrders = orders.filter((o) => o.orderStatus === 'cancelled').length;
  const returnedOrders = orders.filter((o) => o.orderStatus === 'returned').length;
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalSales = nonCancelled.reduce(
    (sum, o) => sum + o.products.reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );

  const now = new Date();
  const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const newCustomers30d = users.filter(
    (u) => u.role === 'customer' && new Date(u.createdAt).getTime() >= thirtyDaysAgo
  ).length;

  // Daily sales (last 7 days)
  const dailyMap = new Map<string, { label: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    dailyMap.set(key, { label, revenue: 0, orders: 0 });
  }
  for (const order of nonCancelled) {
    const key = new Date(order.createdAt).toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (order.paymentStatus === 'paid' || order.orderStatus === 'delivered') {
        bucket.revenue += order.totalAmount;
      }
    }
  }

  // Weekly sales (last 4 weeks)
  const weeklySales: Array<{ label: string; revenue: number; orders: number }> = [];
  for (let w = 3; w >= 0; w -= 1) {
    const end = now.getTime() - w * 7 * 24 * 60 * 60 * 1000;
    const start = end - 7 * 24 * 60 * 60 * 1000;
    const matching = nonCancelled.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= start && ts < end + 1000;
    });
    weeklySales.push({
      label: w === 0 ? 'This wk' : `${w}w ago`,
      orders: matching.length,
      revenue: matching
        .filter((o) => o.paymentStatus === 'paid' || o.orderStatus === 'delivered')
        .reduce((sum, o) => sum + o.totalAmount, 0),
    });
  }

  // Monthly revenue (last 6 months)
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

  // Top-selling products from real order items (fallback to catalog popularity)
  const productMap = new Map(products.map((p) => [p.id, p]));
  const salesAgg = new Map<string, { unitsSold: number; revenue: number }>();
  for (const order of nonCancelled) {
    for (const item of order.products) {
      const cur = salesAgg.get(item.productId) || { unitsSold: 0, revenue: 0 };
      cur.unitsSold += item.quantity;
      cur.revenue += item.unitPrice * item.quantity;
      salesAgg.set(item.productId, cur);
    }
  }
  const topProducts = Array.from(salesAgg.entries())
    .map(([productId, agg]) => {
      const p = productMap.get(productId);
      return {
        productId,
        name: p?.name || 'Product',
        category: p?.category || 'other',
        image: p?.images[0] || '',
        unitsSold: agg.unitsSold,
        revenue: agg.revenue,
        stock: p?.stock ?? 0,
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
    .slice(0, 6);

  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 10);
  const outOfStockProducts = products.filter((p) => p.stock <= 0);

  // Live notifications feed
  const notifications: Array<{
    id: string;
    type: 'low_stock' | 'out_of_stock' | 'pending_order';
    title: string;
    detail: string;
    createdAt: string;
  }> = [];

  for (const p of outOfStockProducts.slice(0, 3)) {
    notifications.push({
      id: `oos_${p.id}`,
      type: 'out_of_stock',
      title: `Out of stock: ${p.name}`,
      detail: `Restock needed in ${p.category} category.`,
      createdAt: p.createdAt,
    });
  }
  for (const p of lowStockProducts.slice(0, 4)) {
    notifications.push({
      id: `low_${p.id}`,
      type: 'low_stock',
      title: `Low stock: ${p.name}`,
      detail: `Only ${p.stock} unit(s) remaining.`,
      createdAt: p.createdAt,
    });
  }
  for (const o of orders.filter((ord) => ord.orderStatus === 'pending').slice(0, 4)) {
    notifications.push({
      id: `ord_${o.id}`,
      type: 'pending_order',
      title: `Pending order ${o.orderNumber}`,
      detail: `${o.shippingAddress.fullName} · ₹${Math.round(o.totalAmount).toLocaleString('en-IN')}`,
      createdAt: o.createdAt,
    });
  }

  sendSuccess(res, 200, 'Admin dashboard stats loaded.', {
    totalSales,
    totalRevenue,
    totalProducts: products.length,
    totalUsers: users.length,
    totalOrders: orders.length,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    returnedOrders,
    activeCoupons: coupons.filter((c) => c.active).length,
    lowStockCount: lowStockProducts.length,
    outOfStockCount: outOfStockProducts.length,
    newCustomers30d,
    dailySales: Array.from(dailyMap.values()),
    weeklySales,
    monthlyRevenue: Array.from(monthlyMap.values()),
    topProducts,
    notifications,
    recentOrders: orders.slice(0, 8),
  });
}

export async function getAdminUsers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const [users, orders] = await Promise.all([storeService.listUsers(), storeService.listOrders()]);
  const enriched = users.map((u) => {
    const userOrders = orders.filter((o) => o.userId === u.id);
    const totalSpent = userOrders
      .filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'returned')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      ...u,
      orderCount: userOrders.length,
      totalSpent,
      lastOrderAt: userOrders[0]?.createdAt || null,
    };
  });
  sendSuccess(res, 200, 'Customers loaded.', enriched);
}

export async function getCustomerOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = await storeService.findUserById(req.params.id);
  if (!user) {
    sendError(res, 404, 'Customer not found.');
    return;
  }
  const orders = await storeService.listOrdersByUser(user.id);
  sendSuccess(res, 200, 'Customer orders loaded.', {
    customer: storeService.toPublicUser(user),
    orders,
  });
}

export async function toggleCustomerBlocked(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const targetId = req.params.id;
  if (req.user && req.user.id === targetId) {
    sendError(res, 400, 'You cannot block your own administrator account.');
    return;
  }
  const target = await storeService.findUserById(targetId);
  if (!target) {
    sendError(res, 404, 'Customer not found.');
    return;
  }
  if (target.role === 'admin') {
    sendError(res, 400, 'Administrator accounts cannot be blocked from customer management.');
    return;
  }
  const isBlocked = Boolean(req.body.isBlocked);
  const updated = await storeService.updateUser(targetId, { isBlocked });
  if (!updated) {
    sendError(res, 404, 'Customer not found.');
    return;
  }
  sendSuccess(
    res,
    200,
    isBlocked ? 'Customer account suspended.' : 'Customer account reactivated.',
    storeService.toPublicUser(updated)
  );
}

export async function updateProductStock(req: AuthenticatedRequest, res: Response): Promise<void> {
  const stock = Math.max(0, Math.floor(Number(req.body.stock)));
  if (Number.isNaN(stock)) {
    sendError(res, 400, 'Valid stock quantity is required.');
    return;
  }
  const updated = await storeService.updateProduct(req.params.id, { stock });
  if (!updated) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  sendSuccess(res, 200, 'Stock quantity updated.', updated);
}

export async function exportReportCsv(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = String(req.params.type || 'orders').toLowerCase();

  if (type === 'inventory') {
    const products = await storeService.listProducts();
    const lines = [
      ['Product ID', 'Name', 'Category', 'Brand', 'Price (INR)', 'Discount Price', 'Stock', 'Status', 'Rating'].map(csvCell).join(','),
      ...products.map((p) =>
        [
          p.id,
          p.name,
          p.category,
          p.brand,
          p.price,
          p.discountPrice ?? '',
          p.stock,
          p.stock <= 0 ? 'Out of Stock' : p.stock <= 10 ? 'Low Stock' : 'In Stock',
          p.rating,
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="fashionhub-inventory-report.csv"');
    res.send(lines.join('\n'));
    return;
  }

  if (type === 'customers') {
    const [users, orders] = await Promise.all([storeService.listUsers(), storeService.listOrders()]);
    const lines = [
      ['User ID', 'Name', 'Email', 'Phone', 'Role', 'Status', 'Orders', 'Total Spent (INR)', 'Joined'].map(csvCell).join(','),
      ...users.map((u) => {
        const userOrders = orders.filter((o) => o.userId === u.id);
        const spent = userOrders
          .filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'returned')
          .reduce((sum, o) => sum + o.totalAmount, 0);
        return [
          u.id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.isBlocked ? 'Blocked' : 'Active',
          userOrders.length,
          spent,
          u.createdAt,
        ]
          .map(csvCell)
          .join(',');
      }),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="fashionhub-customers-report.csv"');
    res.send(lines.join('\n'));
    return;
  }

  // Default: orders report
  const orders = await storeService.listOrders();
  const lines = [
    ['Order Number', 'Customer', 'City', 'Items', 'Subtotal', 'Discount', 'Coupon', 'Shipping', 'Total (INR)', 'Payment Method', 'Payment Status', 'Order Status', 'Date'].map(csvCell).join(','),
    ...orders.map((o) =>
      [
        o.orderNumber,
        o.shippingAddress.fullName,
        o.shippingAddress.city,
        o.products.reduce((s, i) => s + i.quantity, 0),
        o.subtotal,
        o.discountAmount || 0,
        o.couponCode || '',
        o.shippingFee,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.createdAt,
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fashionhub-orders-report.csv"');
  res.send(lines.join('\n'));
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
