import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  calculateAverageRating,
  calculateCartTotals,
  calculateShippingFee,
  FREE_SHIPPING_THRESHOLD,
  getDiscountPercent,
  getEffectivePrice,
  STANDARD_SHIPPING_FEE,
} from './pricing';
import {
  generateRazorpaySignature,
  isValidSafeUrl,
  resolveSafePath,
  stripMongoOperators,
  verifyRazorpayWebhookSignature,
} from './security';
import type { ProductRecord } from '../models/types';

const sampleProducts: ProductRecord[] = [
  {
    id: 'p1',
    name: 'Oversized Shirt',
    description: 'Relaxed cotton twill shirt.',
    price: 1999,
    discountPrice: 1399,
    category: 'men',
    brand: 'FashionHub Studio',
    images: ['/assets/fashionhub/prod-mens-shirt.jpg'],
    sizes: ['M', 'L'],
    colors: ['Black'],
    stock: 10,
    rating: 4.5,
    reviewCount: 10,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Kids Hoodie',
    description: 'Brushed fleece pullover.',
    price: 999,
    discountPrice: null,
    category: 'kids',
    brand: 'Little Loom',
    images: ['/assets/fashionhub/prod-kids-hoodie.jpg'],
    sizes: ['6-7Y'],
    colors: ['Green'],
    stock: 5,
    rating: 4.7,
    reviewCount: 8,
    createdAt: '2026-10-02T00:00:00.000Z',
  },
];

test('getEffectivePrice uses discountPrice when valid and lower than price', () => {
  assert.equal(getEffectivePrice({ price: 1999, discountPrice: 1399 }), 1399);
  assert.equal(getEffectivePrice({ price: 999, discountPrice: null }), 999);
  assert.equal(getEffectivePrice({ price: 999, discountPrice: 1200 }), 999);
});

test('getDiscountPercent rounds discount percentage accurately', () => {
  assert.equal(getDiscountPercent(1999, 1399), 30);
  assert.equal(getDiscountPercent(1999, 1499), 25);
  assert.equal(getDiscountPercent(999, null), 0);
});

test('calculateShippingFee applies free shipping threshold at ₹999', () => {
  assert.equal(calculateShippingFee(0), 0);
  assert.equal(calculateShippingFee(FREE_SHIPPING_THRESHOLD - 1), STANDARD_SHIPPING_FEE);
  assert.equal(calculateShippingFee(FREE_SHIPPING_THRESHOLD), 0);
  assert.equal(calculateShippingFee(2500), 0);
});

test('calculateCartTotals computes authoritative subtotal, shipping, and free-shipping gap', () => {
  const lookup = new Map(sampleProducts.map((p) => [p.id, p]));
  const result = calculateCartTotals(
    [
      { productId: 'p1', quantity: 1, selectedSize: 'M', selectedColor: 'Black' },
      { productId: 'p2', quantity: 2, selectedSize: '6-7Y', selectedColor: 'Green' },
    ],
    lookup
  );
  assert.equal(result.itemCount, 3);
  assert.equal(result.subtotal, 1399 + 1998);
  assert.equal(result.shippingFee, 0);
  assert.equal(result.totalAmount, 3397);
  assert.equal(result.amountToFreeShipping, 0);
});

test('calculateAverageRating returns rounded 1-decimal mean', () => {
  assert.equal(calculateAverageRating([]), 0);
  assert.equal(calculateAverageRating([5, 4, 4]), 4.3);
});

test('Razorpay signature and webhook HMAC verification accept valid signatures and reject tampering', () => {
  const secret = 'unit-test-secret';
  const sig = generateRazorpaySignature('order_123', 'pay_456', secret);
  assert.equal(sig.length, 64);

  const payload = JSON.stringify({ event: 'payment.captured' });
  const webhookSig = verifyRazorpayWebhookSignature(payload, sig, secret);
  assert.equal(webhookSig, false);

  const validWebhookSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  assert.equal(verifyRazorpayWebhookSignature(payload, validWebhookSig, secret), true);
});

test('resolveSafePath confines file access to base directory', () => {
  const base = '/tmp/fashionhub-uploads';
  const safe = resolveSafePath(base, '../../etc/passwd');
  assert.equal(safe, `${base}/passwd`);
  assert.equal(resolveSafePath(base, ''), null);
});

test('stripMongoOperators removes $ and dotted keys recursively', () => {
  const cleaned = stripMongoOperators({
    email: 'a@b.com',
    $gt: '',
    nested: { 'user.role': 'admin', ok: true },
  });
  assert.deepEqual(cleaned, { email: 'a@b.com', nested: { ok: true } });
});

test('isValidSafeUrl blocks javascript: and protocol-relative URLs', () => {
  assert.equal(isValidSafeUrl('https://cdn.example.com/img.jpg'), true);
  assert.equal(isValidSafeUrl('/uploads/photo.png'), true);
  assert.equal(isValidSafeUrl('javascript:alert(1)'), false);
  assert.equal(isValidSafeUrl('//evil.example.com/x.png'), false);
});
