import { Router } from 'express';
import { body } from 'express-validator';
import * as productController from '../controllers/productController';
import * as reviewController from '../controllers/reviewController';
import { requireRole, verifyToken } from '../middleware/auth';
import { imageUpload } from '../middleware/upload';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.get('/', productController.listProducts);
router.get('/search', productController.searchProducts);
router.get('/category/:category', productController.getProductsByCategory);

router.get('/:id/reviews', reviewController.listProductReviews);
router.post(
  '/:id/reviews',
  verifyToken,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
    body('comment').trim().isLength({ min: 3, max: 1000 }).withMessage('Please share a brief review (at least 3 characters).'),
  ],
  validateRequest,
  reviewController.addProductReview
);

router.get('/:id', productController.getProductById);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  imageUpload.array('images', 5),
  [
    body('name').trim().isLength({ min: 2, max: 140 }).withMessage('Product name is required.'),
    body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Product description must be at least 10 characters.'),
    body('price').isFloat({ gt: 0 }).withMessage('Price must be a positive number.'),
    body('category').trim().notEmpty().withMessage('Category is required.'),
    body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be zero or greater.'),
  ],
  validateRequest,
  productController.createProduct
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  imageUpload.array('images', 5),
  [
    body('price').optional().isFloat({ gt: 0 }).withMessage('Price must be a positive number.'),
    body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be zero or greater.'),
  ],
  validateRequest,
  productController.updateProduct
);

router.delete('/:id', verifyToken, requireRole('admin'), productController.deleteProduct);

export default router;
