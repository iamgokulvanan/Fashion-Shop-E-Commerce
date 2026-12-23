import crypto from 'crypto';
import { env } from '../config/env';
import { razorpayClient } from '../config/razorpay';
import {
  generateRazorpaySignature,
  timingSafeEqualHex,
  verifyRazorpayWebhookSignature,
} from '../utils/security';

export interface CreatedRazorpayOrder {
  razorpayOrderId: string;
  amount: number; // in paise
  currency: string;
  keyId: string | null;
  mode: 'live' | 'sandbox';
}

export async function createRazorpayOrder(
  amountInInr: number,
  receipt: string
): Promise<CreatedRazorpayOrder> {
  const amountPaise = Math.round(amountInInr * 100);

  if (razorpayClient && env.razorpay.isLiveConfigured) {
    const order = await razorpayClient.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      payment_capture: true,
    });
    return {
      razorpayOrderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: env.razorpay.keyId,
      mode: 'live',
    };
  }

  // Sandbox mode uses server-only ephemeral HMAC secret for genuine signature verification testing
  const sandboxOrderId = `order_fh_${crypto.randomBytes(6).toString('hex')}`;
  return {
    razorpayOrderId: sandboxOrderId,
    amount: amountPaise,
    currency: 'INR',
    keyId: null,
    mode: 'sandbox',
  };
}

export function getActiveRazorpaySecret(): string {
  return env.razorpay.isLiveConfigured ? env.razorpay.keySecret : env.razorpay.webhookSecret;
}

export function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  const expected = generateRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    getActiveRazorpaySecret()
  );
  return timingSafeEqualHex(expected, signature);
}

export function createSandboxSignatureForVerification(
  razorpayOrderId: string,
  razorpayPaymentId: string
): string | null {
  if (env.razorpay.isLiveConfigured) return null;
  return generateRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    getActiveRazorpaySecret()
  );
}

export function verifyWebhook(rawBody: Buffer | string, signature: string): boolean {
  return verifyRazorpayWebhookSignature(rawBody, signature, env.razorpay.webhookSecret);
}
