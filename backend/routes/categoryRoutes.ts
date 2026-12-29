import { Router } from 'express';
import { body } from 'express-validator';
import * as categoryController from '../controllers/categoryController';
import { requireRole, verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.get('/', categoryController.listCategories);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Category name is required.'),
    body('slug').optional().trim().isLength({ max: 60 }),
    body('description').optional().trim().isLength({ max: 300 }),
  ],
  validateRequest,
  categoryController.createCategory
);

router.delete('/:id', verifyToken, requireRole('admin'), categoryController.deleteCategory);

export default router;
