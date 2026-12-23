import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

function formatWishlist(userId: string) {
  const wl = storeService.getOrCreateWishlist(userId);
  const productMap = storeService.getProductMap();
  return {
    productIds: wl.products,
    products: wl.products.map((id) => productMap.get(id)).filter(Boolean),
  };
}

export function getWishlist(req: AuthenticatedRequest, res: Response): void {
  sendSuccess(res, 200, 'Wishlist loaded.', formatWishlist(req.user!.id));
}

export function addToWishlist(req: AuthenticatedRequest, res: Response): void {
  const productId = sanitizeString(req.body.productId, 80);
  if (!storeService.findProductById(productId)) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  const wl = storeService.getOrCreateWishlist(req.user!.id);
  if (!wl.products.includes(productId)) {
    wl.products.unshift(productId);
    storeService.saveWishlist(wl);
  }
  sendSuccess(res, 200, 'Added to wishlist.', formatWishlist(req.user!.id));
}

export function removeFromWishlist(req: AuthenticatedRequest, res: Response): void {
  const productId = sanitizeString(req.params.productId, 80);
  const wl = storeService.getOrCreateWishlist(req.user!.id);
  wl.products = wl.products.filter((id) => id !== productId);
  storeService.saveWishlist(wl);
  sendSuccess(res, 200, 'Removed from wishlist.', formatWishlist(req.user!.id));
}
