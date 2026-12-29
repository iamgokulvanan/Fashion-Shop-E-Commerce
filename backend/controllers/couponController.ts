import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import type { CouponType } from '../models/types';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { calculateCartTotals, calculateCouponDiscount } from '../utils/pricing';
import { sanitizeString } from '../utils/security';

export async function validateCouponForCart(
  codeRaw: string,
  userId: string,
  subtotal: number
): Promise<
  | { ok: true; couponId: string; code: string; discountAmount: number; description: string }
  | { ok: false; message: string }
> {
  const code = sanitizeString(codeRaw, 40).toUpperCase();
  if (!code) return { ok: false, message: 'Please enter a coupon code.' };

  const coupon = await storeService.findCouponByCode(code);
  if (!coupon || !coupon.active) {
    return { ok: false, message: 'Coupon code is invalid or inactive.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    return { ok: false, message: 'This coupon has expired.' };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      ok: false,
      message: `Minimum order of ₹${Math.round(coupon.minOrderAmount)} required for ${coupon.code}.`,
    };
  }
  if (typeof coupon.usageLimit === 'number' && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, message: 'This coupon has reached its maximum usage limit.' };
  }
  const userUses = await storeService.countCouponUsageByUser(coupon.id, userId);
  if (userUses >= coupon.perUserLimit) {
    return { ok: false, message: 'You have already used this coupon the maximum number of times.' };
  }

  const discountAmount = calculateCouponDiscount(subtotal, coupon);
  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    description: coupon.description,
  };
}

export async function listActiveCoupons(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const now = Date.now();
  const coupons = (await storeService.listCoupons()).filter(
    (c) => c.active && (!c.expiresAt || new Date(c.expiresAt).getTime() > now)
  );
  sendSuccess(res, 200, 'Active coupons loaded.', coupons);
}

export async function applyCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const code = sanitizeString(req.body.code, 40).toUpperCase();
  const [cart, productMap] = await Promise.all([
    storeService.getOrCreateCart(req.user!.id),
    storeService.getProductMap(),
  ]);
  const totals = calculateCartTotals(cart.products, productMap);
  const result = await validateCouponForCart(code, req.user!.id, totals.subtotal);
  if (!result.ok) {
    sendError(res, 400, result.message);
    return;
  }
  const finalTotal = Math.max(0, totals.subtotal - result.discountAmount + totals.shippingFee);
  sendSuccess(res, 200, `Coupon ${result.code} applied!`, {
    code: result.code,
    description: result.description,
    discountAmount: result.discountAmount,
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    finalTotal,
  });
}

export async function adminListCoupons(_req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Coupons loaded.', await storeService.listCoupons());
}

export async function adminCreateCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const code = sanitizeString(req.body.code, 40).toUpperCase();
  if (await storeService.findCouponByCode(code)) {
    sendError(res, 409, `Coupon code "${code}" already exists.`);
    return;
  }

  const discountType: CouponType = req.body.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(req.body.discountValue);
  if (discountType === 'percentage' && (discountValue <= 0 || discountValue > 90)) {
    sendError(res, 400, 'Percentage discount must be between 1 and 90.');
    return;
  }

  const coupon = await storeService.createCoupon({
    code,
    description: sanitizeString(req.body.description, 200),
    discountType,
    discountValue,
    minOrderAmount: Math.max(0, Number(req.body.minOrderAmount) || 0),
    maxDiscount:
      req.body.maxDiscount !== undefined && req.body.maxDiscount !== '' && req.body.maxDiscount !== null
        ? Number(req.body.maxDiscount)
        : null,
    usageLimit:
      req.body.usageLimit !== undefined && req.body.usageLimit !== '' && req.body.usageLimit !== null
        ? Math.max(1, Math.floor(Number(req.body.usageLimit)))
        : null,
    perUserLimit: Math.max(1, Math.floor(Number(req.body.perUserLimit) || 1)),
    active: req.body.active !== false && req.body.active !== 'false',
    expiresAt: req.body.expiresAt ? new Date(String(req.body.expiresAt)).toISOString() : null,
  });
  sendSuccess(res, 201, 'Coupon created successfully.', coupon);
}

export async function adminToggleCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const updated = await storeService.updateCoupon(req.params.id, {
    active: Boolean(req.body.active),
  });
  if (!updated) {
    sendError(res, 404, 'Coupon not found.');
    return;
  }
  sendSuccess(res, 200, 'Coupon updated.', updated);
}

export async function adminDeleteCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await storeService.deleteCoupon(req.params.id);
  if (!deleted) {
    sendError(res, 404, 'Coupon not found.');
    return;
  }
  sendSuccess(res, 200, 'Coupon deleted.');
}
