import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import type { OrderStatus, PaymentMethod, ShippingAddress } from '../models/types';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { calculateCartTotals } from '../utils/pricing';
import { sanitizeString } from '../utils/security';

const ALLOWED_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export async function createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user!.id;
  const cart = await storeService.getOrCreateCart(userId);

  if (cart.products.length === 0) {
    sendError(res, 400, 'Your cart is empty. Add products before placing an order.');
    return;
  }

  const shippingAddress: ShippingAddress = {
    fullName: sanitizeString(req.body.shippingAddress?.fullName, 100),
    phone: sanitizeString(req.body.shippingAddress?.phone, 24),
    street: sanitizeString(req.body.shippingAddress?.street, 200),
    city: sanitizeString(req.body.shippingAddress?.city, 80),
    state: sanitizeString(req.body.shippingAddress?.state, 80),
    postalCode: sanitizeString(req.body.shippingAddress?.postalCode, 16),
    country: sanitizeString(req.body.shippingAddress?.country, 60) || 'India',
  };

  const paymentMethod: PaymentMethod = req.body.paymentMethod === 'cod' ? 'cod' : 'razorpay';

  // Server-authoritative recalculation from stored product catalog prices and stock
  const productMap = await storeService.getProductMap();
  const calculated = calculateCartTotals(cart.products, productMap);

  if (calculated.items.length === 0) {
    sendError(res, 400, 'No valid products found in cart.');
    return;
  }

  for (const line of calculated.items) {
    if (line.quantity > line.stock) {
      sendError(res, 400, `Insufficient stock for "${line.name}". Available: ${line.stock}.`);
      return;
    }
  }

  const order = await storeService.createOrder({
    userId,
    products: calculated.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      brand: i.brand,
      image: i.image,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      selectedSize: i.selectedSize,
      selectedColor: i.selectedColor,
    })),
    shippingAddress,
    subtotal: calculated.subtotal,
    shippingFee: calculated.shippingFee,
    totalAmount: calculated.totalAmount,
    paymentMethod,
    paymentStatus: 'pending',
    orderStatus: paymentMethod === 'cod' ? 'confirmed' : 'pending',
    razorpayOrderId: null,
    razorpayPaymentId: null,
    stockDeducted: false,
  });

  if (paymentMethod === 'cod') {
    const stockResult = await storeService.deductStockForOrder(order);
    if (!stockResult.ok) {
      await storeService.updateOrder(order.id, { orderStatus: 'cancelled' });
      sendError(res, 409, `Insufficient stock for "${stockResult.missingItem}".`);
      return;
    }
    cart.products = [];
    await storeService.saveCart(cart);
  }

  sendSuccess(res, 201, 'Order created successfully.', order);
}

export async function getMyOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
  const orders = await storeService.listOrdersByUser(req.user!.id);
  sendSuccess(res, 200, 'Orders loaded.', orders);
}

export async function getOrderById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }
  if (req.user!.role !== 'admin' && order.userId !== req.user!.id) {
    sendError(res, 403, 'You do not have access to this order.');
    return;
  }
  sendSuccess(res, 200, 'Order retrieved.', order);
}

export async function listAllOrders(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const orders = await storeService.listOrders();
  sendSuccess(res, 200, 'All orders retrieved.', orders);
}

export async function updateOrderStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = sanitizeString(req.body.status || req.body.orderStatus, 30) as OrderStatus;
  if (!ALLOWED_STATUSES.includes(status)) {
    sendError(res, 400, `Invalid order status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.`);
    return;
  }

  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }

  if (status === 'cancelled' && order.orderStatus !== 'cancelled') {
    await storeService.restoreStockForOrder(order);
  }

  const updated = await storeService.updateOrder(order.id, {
    orderStatus: status,
    ...(status === 'delivered' && order.paymentMethod === 'cod' ? { paymentStatus: 'paid' } : {}),
  });
  sendSuccess(res, 200, 'Order status updated.', updated);
}

export async function cancelOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }
  if (req.user!.role !== 'admin' && order.userId !== req.user!.id) {
    sendError(res, 403, 'You cannot cancel another customer’s order.');
    return;
  }
  if (order.orderStatus === 'shipped' || order.orderStatus === 'delivered') {
    sendError(res, 400, 'Orders that have already shipped or been delivered cannot be cancelled.');
    return;
  }
  if (order.orderStatus === 'cancelled') {
    sendSuccess(res, 200, 'Order is already cancelled.', order);
    return;
  }

  await storeService.restoreStockForOrder(order);
  const updated = await storeService.updateOrder(order.id, {
    orderStatus: 'cancelled',
    ...(order.paymentStatus === 'paid' ? { paymentStatus: 'refunded' } : {}),
  });
  sendSuccess(res, 200, 'Order cancelled and inventory restored.', updated);
}
