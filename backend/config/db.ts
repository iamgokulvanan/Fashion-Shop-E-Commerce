import mongoose from 'mongoose';
import { env } from './env';

let connected = false;
let connectionPromise: Promise<boolean> | null = null;
let seeded = false;

async function ensureSeeded(): Promise<void> {
  if (seeded || !isMongoConnected()) return;
  try {
    const [{ CategoryModel, ProductModel, ReviewModel }, { SEED_CATEGORIES, SEED_PRODUCTS, SEED_REVIEWS }] =
      await Promise.all([
        import('../models/mongooseSchemas'),
        import('../utils/seedData'),
      ]);

    const [catCount, prodCount, revCount] = await Promise.all([
      CategoryModel.countDocuments(),
      ProductModel.countDocuments(),
      ReviewModel.countDocuments(),
    ]);

    if (catCount === 0 && SEED_CATEGORIES.length > 0) {
      await CategoryModel.insertMany(SEED_CATEGORIES, { ordered: false }).catch(() => {});
    }
    if (prodCount === 0 && SEED_PRODUCTS.length > 0) {
      await ProductModel.insertMany(SEED_PRODUCTS, { ordered: false }).catch(() => {});
    }
    if (revCount === 0 && SEED_REVIEWS.length > 0) {
      await ReviewModel.insertMany(SEED_REVIEWS, { ordered: false }).catch(() => {});
    }
    seeded = true;
  } catch (err) {
    console.warn('MongoDB seed check failed:', (err as Error).message);
  }
}

export async function connectDatabase(): Promise<boolean> {
  if (!env.mongoUri) {
    return false;
  }
  if (mongoose.connection.readyState === 1) {
    connected = true;
    await ensureSeeded();
    return true;
  }
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    })
    .then(async () => {
      connected = true;
      console.log('MongoDB Atlas connected successfully.');
      await ensureSeeded();
      return true;
    })
    .catch((err) => {
      console.warn(
        'MongoDB connection failed; falling back to local store.',
        (err as Error).message
      );
      connected = false;
      connectionPromise = null;
      return false;
    });

  return connectionPromise;
}

export function isMongoConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}
