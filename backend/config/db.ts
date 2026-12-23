import mongoose from 'mongoose';
import { env } from './env';

let connected = false;

export async function connectDatabase(): Promise<boolean> {
  if (!env.mongoUri) {
    return false;
  }
  try {
    await mongoose.connect(env.mongoUri);
    connected = true;
    console.log('MongoDB Atlas connected successfully.');
    return true;
  } catch (err) {
    console.warn('MongoDB connection failed; falling back to local persistent store.', (err as Error).message);
    connected = false;
    return false;
  }
}

export function isMongoConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}
