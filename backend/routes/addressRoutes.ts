import { Router } from 'express';
import { body } from 'express-validator';
import * as addressController from '../controllers/addressController';
import { verifyToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(verifyToken);

router.get('/', addressController.listAddresses);

router.post(
  '/',
  [
    body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('phone').trim().isLength({ min: 7, max: 24 }).withMessage('Valid phone number is required.'),
    body('street').trim().isLength({ min: 4, max: 200 }).withMessage('Street address is required.'),
    body('city').trim().isLength({ min: 2, max: 80 }).withMessage('City is required.'),
    body('state').trim().isLength({ min: 2, max: 80 }).withMessage('State is required.'),
    body('postalCode').trim().isLength({ min: 4, max: 16 }).withMessage('Postal code is required.'),
    body('country').optional().trim().isLength({ max: 60 }),
    body('label').optional().trim().isLength({ max: 40 }),
    body('isDefault').optional().isBoolean(),
  ],
  validateRequest,
  addressController.createAddress
);

router.put(
  '/:id',
  [
    body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
    body('phone').optional().trim().isLength({ min: 7, max: 24 }),
    body('street').optional().trim().isLength({ min: 4, max: 200 }),
    body('city').optional().trim().isLength({ min: 2, max: 80 }),
    body('state').optional().trim().isLength({ min: 2, max: 80 }),
    body('postalCode').optional().trim().isLength({ min: 4, max: 16 }),
    body('country').optional().trim().isLength({ max: 60 }),
    body('label').optional().trim().isLength({ max: 40 }),
    body('isDefault').optional().isBoolean(),
  ],
  validateRequest,
  addressController.updateAddress
);

router.delete('/:id', addressController.deleteAddress);

export default router;
