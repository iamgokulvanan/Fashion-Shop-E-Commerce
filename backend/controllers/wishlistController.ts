import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

async function formatWishlist(userId: string) {
  const [wl, productMap] = await Promise.all([
    storeService.getOrCreateWishlist(userId),
    storeService.getProductMap(),
  ]);
  return {
    productIds: wl.products,
    products: wl.products.map((id) => productMap.get(id)).filter(Boolean),
  };
}

export async function getWishlist(req: AuthenticatedRequest, res: Response): Promise<void> {
  sendSuccess(res, 200, 'Wishlist loaded.', await formatWishlist(req.user!.id));
}

export async function addToWishlist(req: AuthenticatedRequest, res: Response): Promise<void> {
  const productId = sanitizeString(req.body.productId, 80);
  if (!(await storeService.findProductById(productId))) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  const wl = await storeService.getOrCreateWishlist(req.user!.id);
  if (!wl.products.includes(productId)) {
    wl.products.unshift(productId);
    await storeService.saveWishlist(wl);
  }
  sendSuccess(res, 200, 'Added to wishlist.', await formatWishlist(req.user!.id));
}

export async function removeFromWishlist(req: AuthenticatedRequest, res: Response): Promise<void> {
  const productId = sanitizeString(req.params.productId, 80);
  const wl = await storeService.getOrCreateWishlist(req.user!.id);
  wl.products = wl.products.filter((id) => id !== productId);
  await storeService.saveWishlist(wl);
  sendSuccess(res, 200, 'Removed from wishlist.', await formatWishlist(req.user!.id));
}
