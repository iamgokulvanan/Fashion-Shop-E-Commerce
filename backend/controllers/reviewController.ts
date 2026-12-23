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

  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body.rating))));
  const comment = sanitizeString(req.body.comment, 1000);

  const review = await storeService.addReview({
    userId: req.user!.id,
    userName: req.user!.name,
    productId: product.id,
    rating,
    comment,
  });

  sendSuccess(res, 201, 'Review submitted. Thank you for your feedback!', review);
}
