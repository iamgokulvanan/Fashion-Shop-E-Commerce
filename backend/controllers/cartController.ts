import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { calculateCartTotals } from '../utils/pricing';
import { sanitizeString } from '../utils/security';

async function formatCart(userId: string) {
  const [cart, productMap] = await Promise.all([
    storeService.getOrCreateCart(userId),
    storeService.getProductMap(),
  ]);
  return calculateCartTotals(cart.products, productMap);
}

export async function getCart(req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Cart loaded.', await formatCart(req.user!.id));
}

export async function addToCart(req: AuthenticatedRequest, res: Response): Promise<void> {
  const productId = sanitizeString(req.body.productId, 80);
  const quantity = Math.max(1, Math.min(20, Math.floor(Number(req.body.quantity) || 1)));
  const product = await storeService.findProductById(productId);

  if (!product) {
    sendError(res, 404, 'Product not found.');
    return;
  }

  const selectedSize = sanitizeString(req.body.selectedSize, 30) || product.sizes[0] || 'One Size';
  const selectedColor = sanitizeString(req.body.selectedColor, 40) || product.colors[0] || 'Default';

  const cart = await storeService.getOrCreateCart(req.user!.id);
  const existing = cart.products.find(
    (item) =>
      item.productId === productId &&
      item.selectedSize === selectedSize &&
      item.selectedColor === selectedColor
  );

  const nextQty = (existing ? existing.quantity : 0) + quantity;
  if (nextQty > product.stock) {
    sendError(res, 400, `Only ${product.stock} item(s) of "${product.name}" available in stock.`);
    return;
  }

  if (existing) {
    existing.quantity = nextQty;
  } else {
    cart.products.push({ productId, quantity, selectedSize, selectedColor });
  }

  await storeService.saveCart(cart);
  sendSuccess(res, 200, 'Added to cart.', await formatCart(req.user!.id));
}

export async function updateCartItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const productId = sanitizeString(req.body.productId, 80);
  const quantity = Math.floor(Number(req.body.quantity));
  const selectedSize = sanitizeString(req.body.selectedSize, 30);
  const selectedColor = sanitizeString(req.body.selectedColor, 40);

  const cart = await storeService.getOrCreateCart(req.user!.id);
  const idx = cart.products.findIndex(
    (item) =>
      item.productId === productId &&
      (!selectedSize || item.selectedSize === selectedSize) &&
      (!selectedColor || item.selectedColor === selectedColor)
  );

  if (idx === -1) {
    sendError(res, 404, 'Cart item not found.');
    return;
  }

  if (quantity <= 0) {
    cart.products.splice(idx, 1);
  } else {
    const product = await storeService.findProductById(productId);
    if (!product) {
      sendError(res, 404, 'Product no longer exists.');
      return;
    }
    if (quantity > product.stock) {
      sendError(res, 400, `Only ${product.stock} unit(s) available in stock.`);
      return;
    }
    cart.products[idx].quantity = quantity;
  }

  await storeService.saveCart(cart);
  sendSuccess(res, 200, 'Cart updated.', await formatCart(req.user!.id));
}

export async function removeCartItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const productId = sanitizeString(req.params.productId, 80);
  const selectedSize = sanitizeString(req.query.size, 30);
  const selectedColor = sanitizeString(req.query.color, 40);

  const cart = await storeService.getOrCreateCart(req.user!.id);
  const before = cart.products.length;

  cart.products = cart.products.filter((item) => {
    if (item.productId !== productId) return true;
    if (selectedSize && item.selectedSize !== selectedSize) return true;
    if (selectedColor && item.selectedColor !== selectedColor) return true;
    return false;
  });

  if (cart.products.length === before) {
    sendError(res, 404, 'Item not found in cart.');
    return;
  }

  await storeService.saveCart(cart);
  sendSuccess(res, 200, 'Item removed from cart.', await formatCart(req.user!.id));
}

export async function clearCart(req: AuthenticatedRequest, res: Response): Promise<void> {
  const cart = await storeService.getOrCreateCart(req.user!.id);
  cart.products = [];
  await storeService.saveCart(cart);
  sendSuccess(res, 200, 'Cart cleared.', await formatCart(req.user!.id));
}
