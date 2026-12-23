import { Router } from 'express';
import { isMongoConnected } from '../config/db';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';
import adminRoutes from './adminRoutes';
import authRoutes from './authRoutes';
import cartRoutes from './cartRoutes';
import categoryRoutes from './categoryRoutes';
import newsletterRoutes from './newsletterRoutes';
import orderRoutes from './orderRoutes';
import paymentRoutes from './paymentRoutes';
import productRoutes from './productRoutes';
import wishlistRoutes from './wishlistRoutes';

const router = Router();

router.get('/health', (_req, res) => {
  sendSuccess(res, 200, 'FashionHub API is healthy.', {
    status: 'ok',
    database: isMongoConnected() ? 'mongodb-atlas' : 'local-fallback',
    persistentDb: isMongoConnected(),
    payments: env.razorpay.isLiveConfigured ? 'razorpay-live' : 'razorpay-sandbox',
    media: env.isCloudinaryConfigured ? 'cloudinary' : 'local-uploads',
  });
});

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/newsletter', newsletterRoutes);

export default router;
