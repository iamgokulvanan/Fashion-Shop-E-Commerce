import crypto from 'crypto';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import {
  createRazorpayOrder,
  createSandboxSignatureForVerification,
  verifyPaymentSignature,
  verifyWebhook,
} from '../services/paymentService';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

export async function initiateRazorpayPayment(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const orderId = sanitizeString(req.body.orderId, 80);
  const order = await storeService.findOrderById(orderId);

  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }
  if (req.user!.role !== 'admin' && order.userId !== req.user!.id) {
    sendError(res, 403, 'Unauthorized payment initiation attempt.');
    return;
  }
  if (order.paymentStatus === 'paid') {
    sendError(res, 409, 'This order has already been paid.');
    return;
  }
  if (order.orderStatus === 'cancelled') {
    sendError(res, 400, 'Cannot pay for a cancelled order.');
    return;
  }

  const rzpOrder = await createRazorpayOrder(order.totalAmount, order.orderNumber);
  await storeService.updateOrder(order.id, { razorpayOrderId: rzpOrder.razorpayOrderId });
  await storeService.recordPayment({
    orderId: order.id,
    provider: rzpOrder.mode === 'live' ? 'razorpay' : 'razorpay-sandbox',
    method: 'razorpay',
    amount: order.totalAmount,
    currency: rzpOrder.currency,
    status: 'pending',
    razorpayOrderId: rzpOrder.razorpayOrderId,
  });

  const sandboxPaymentId =
    rzpOrder.mode === 'sandbox' ? `pay_fh_${crypto.randomBytes(6).toString('hex')}` : null;
  const sandboxSignature =
    rzpOrder.mode === 'sandbox' && sandboxPaymentId
      ? createSandboxSignatureForVerification(rzpOrder.razorpayOrderId, sandboxPaymentId)
      : null;

  sendSuccess(res, 200, 'Razorpay payment order created.', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    razorpayOrderId: rzpOrder.razorpayOrderId,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: rzpOrder.keyId,
    mode: rzpOrder.mode,
    ...(rzpOrder.mode === 'sandbox' ? { sandboxPaymentId, sandboxSignature } : {}),
  });
}

export async function verifyRazorpayPayment(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const orderId = sanitizeString(req.body.orderId, 80);
  const razorpayOrderId = sanitizeString(req.body.razorpayOrderId, 120);
  const razorpayPaymentId = sanitizeString(req.body.razorpayPaymentId, 120);
  const razorpaySignature = sanitizeString(req.body.razorpaySignature, 200);

  const order = await storeService.findOrderById(orderId);
  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }
  if (req.user!.role !== 'admin' && order.userId !== req.user!.id) {
    sendError(res, 403, 'Unauthorized payment verification attempt.');
    return;
  }

  if (order.paymentStatus === 'paid') {
    sendSuccess(res, 200, 'Payment was already verified.', order);
    return;
  }

  if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
    sendError(res, 400, 'Razorpay order ID mismatch.');
    return;
  }

  const isValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    await storeService.updateOrder(order.id, { paymentStatus: 'failed' });
    await storeService.recordPayment({
      orderId: order.id,
      provider: 'razorpay',
      method: 'razorpay',
      amount: order.totalAmount,
      currency: 'INR',
      status: 'failed',
      razorpayOrderId,
      razorpayPaymentId,
      failureReason: 'Invalid HMAC signature',
    });
    sendError(res, 400, 'Invalid payment signature. Transaction could not be verified.');
    return;
  }

  const stockResult = await storeService.deductStockForOrder(order);
  if (!stockResult.ok) {
    await storeService.updateOrder(order.id, {
      paymentStatus: 'refunded',
      orderStatus: 'cancelled',
      razorpayPaymentId,
    });
    sendError(
      res,
      409,
      `Item "${stockResult.missingItem}" went out of stock. Payment marked for refund.`
    );
    return;
  }

  const updated = await storeService.updateOrder(order.id, {
    paymentStatus: 'paid',
    orderStatus: 'confirmed',
    razorpayOrderId,
    razorpayPaymentId,
  });

  await storeService.recordPayment({
    orderId: order.id,
    provider: 'razorpay',
    method: 'razorpay',
    amount: order.totalAmount,
    currency: 'INR',
    status: 'paid',
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  const cart = await storeService.getOrCreateCart(order.userId);
  cart.products = [];
  await storeService.saveCart(cart);

  sendSuccess(res, 200, 'Payment verified and order confirmed.', updated);
}

export async function markPaymentFailed(req: AuthenticatedRequest, res: Response): Promise<void> {
  const order = await storeService.findOrderById(sanitizeString(req.body.orderId, 80));
  if (!order) {
    sendError(res, 404, 'Order not found.');
    return;
  }
  if (req.user!.role !== 'admin' && order.userId !== req.user!.id) {
    sendError(res, 403, 'Unauthorized.');
    return;
  }
  if (order.paymentStatus === 'paid') {
    sendError(res, 409, 'Paid orders cannot be marked as failed.');
    return;
  }
  const updated = await storeService.updateOrder(order.id, { paymentStatus: 'failed' });
  await storeService.recordPayment({
    orderId: order.id,
    provider: 'razorpay',
    method: order.paymentMethod,
    amount: order.totalAmount,
    currency: 'INR',
    status: 'failed',
    razorpayOrderId: order.razorpayOrderId || null,
    failureReason: 'Cancelled or failed by customer',
  });
  sendSuccess(res, 200, 'Payment marked as failed.', updated);
}

export async function handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody =
    (req as Request & { rawBody?: Buffer }).rawBody || Buffer.from(JSON.stringify(req.body));

  if (!verifyWebhook(rawBody, signature)) {
    sendError(res, 401, 'Invalid webhook signature.');
    return;
  }

  const eventId = sanitizeString(
    req.headers['x-razorpay-event-id'] || req.body?.payload?.payment?.entity?.id,
    120
  );
  if (eventId && (await storeService.hasProcessedPaymentEvent(eventId))) {
    sendSuccess(res, 200, 'Webhook event already processed.');
    return;
  }

  const eventType = sanitizeString(req.body?.event, 80);
  const entity = req.body?.payload?.payment?.entity;
  const rzpOrderId = sanitizeString(entity?.order_id, 120);
  const rzpPaymentId = sanitizeString(entity?.id, 120);

  if (rzpOrderId) {
    const order = await storeService.findOrderByRazorpayOrderId(rzpOrderId);
    if (order) {
      if (eventType === 'payment.captured' && order.paymentStatus !== 'paid') {
        await storeService.deductStockForOrder(order);
        await storeService.updateOrder(order.id, {
          paymentStatus: 'paid',
          orderStatus: 'confirmed',
          razorpayPaymentId: rzpPaymentId,
        });
      } else if (eventType === 'payment.failed' && order.paymentStatus === 'pending') {
        await storeService.updateOrder(order.id, { paymentStatus: 'failed' });
      }
      if (eventId) {
        await storeService.markPaymentEventProcessed({
          eventId,
          orderId: order.id,
          status: eventType,
          processedAt: new Date().toISOString(),
        });
      }
    }
  }

  sendSuccess(res, 200, 'Webhook processed.');
}
