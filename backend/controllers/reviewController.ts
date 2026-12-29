import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

export async function listProductReviews(req: AuthenticatedRequest, res: Response): Promise<void> {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  const reviews = await storeService.listReviewsByProduct(product.id);
  sendSuccess(res, 200, 'Reviews loaded.', reviews);
}

export async function addProductReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, 'Product not found.');
    return;
  }

  const userId = req.user!.id;

  // Prevent duplicate reviews for the same product by the same user
  if (await storeService.hasUserReviewedProduct(userId, product.id)) {
    sendError(res, 409, 'You have already reviewed this product.');
    return;
  }

  // Allow only verified purchasers (non-cancelled order containing this product)
  const orderId = await storeService.hasUserPurchasedProduct(userId, product.id);
  if (!orderId && req.user!.role !== 'admin') {
    sendError(
      res,
      403,
      'Only verified purchasers can review this product. Complete an order first to leave feedback.'
    );
    return;
  }

  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body.rating))));
  const comment = sanitizeString(req.body.comment, 1000);

  const review = await storeService.addReview({
    userId,
    userName: req.user!.name,
    productId: product.id,
    orderId,
    rating,
    comment,
    verifiedPurchase: Boolean(orderId),
  });

  sendSuccess(res, 201, 'Review submitted. Thank you for your feedback!', review);
}
