import type { CartItem, ProductRecord } from '../models/types';

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 99;

export function getEffectivePrice(product: Pick<ProductRecord, 'price' | 'discountPrice'>): number {
  if (
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
  ) {
    return product.discountPrice;
  }
  return product.price;
}

export function getDiscountPercent(price: number, discountPrice?: number | null): number {
  if (!discountPrice || discountPrice <= 0 || discountPrice >= price || price <= 0) {
    return 0;
  }
  return Math.round(((price - discountPrice) / price) * 100);
}

export function calculateShippingFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}

export interface CalculatedCartItem {
  productId: string;
  name: string;
  brand: string;
  image: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
  lineTotal: number;
  stock: number;
}

export interface CalculatedCartTotals {
  items: CalculatedCartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  amountToFreeShipping: number;
}

export function calculateCartTotals(
  cartItems: CartItem[],
  productLookup: Map<string, ProductRecord>
): CalculatedCartTotals {
  const items: CalculatedCartItem[] = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cartItems) {
    const product = productLookup.get(item.productId);
    if (!product) continue;

    const unitPrice = getEffectivePrice(product);
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const lineTotal = unitPrice * quantity;

    subtotal += lineTotal;
    itemCount += quantity;

    items.push({
      productId: product.id,
      name: product.name,
      brand: product.brand,
      image: product.images[0] || '',
      unitPrice,
      originalPrice: product.price,
      quantity,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
      lineTotal,
      stock: product.stock,
    });
  }

  const shippingFee = calculateShippingFee(subtotal);
  const totalAmount = subtotal + shippingFee;
  const amountToFreeShipping =
    subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return {
    items,
    itemCount,
    subtotal,
    shippingFee,
    totalAmount,
    amountToFreeShipping,
  };
}

export function calculateAverageRating(ratings: number[]): number {
  if (!ratings.length) return 0;
  const sum = ratings.reduce((acc, r) => acc + r, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon: {
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    maxDiscount?: number | null;
  }
): number {
  if (subtotal <= 0 || coupon.discountValue <= 0) return 0;
  let discount =
    coupon.discountType === 'percentage'
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;
  if (
    coupon.discountType === 'percentage' &&
    typeof coupon.maxDiscount === 'number' &&
    coupon.maxDiscount > 0
  ) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  return Math.min(subtotal, Math.round(discount));
}
