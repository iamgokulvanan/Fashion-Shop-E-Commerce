import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral in-memory fallback prevents hardcoded signing secrets when JWT_SECRET is unset
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
const ephemeralWebhookSecret = crypto.randomBytes(24).toString('hex');

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || ephemeralJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'fh_access_token',
  frontendUrl: (process.env.FRONTEND_URL || process.env.APP_URL || '').trim(),
  adminEmail: (process.env.ADMIN_EMAIL || 'iamgokulvanan@gmail.com').trim().toLowerCase(),
  adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
  cloudinary: {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
  },
  razorpay: {
    keyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim() || ephemeralWebhookSecret,
    isLiveConfigured: Boolean(
      (process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim()
    ),
  },
  hasPersistentJwtSecret: Boolean((process.env.JWT_SECRET || '').trim()),
  isCloudinaryConfigured: Boolean(
    (process.env.CLOUDINARY_CLOUD_NAME || '').trim() &&
      (process.env.CLOUDINARY_API_KEY || '').trim() &&
      (process.env.CLOUDINARY_API_SECRET || '').trim()
  ),
};
