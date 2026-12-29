import { PrismaClient } from '@prisma/client';
import { env } from './env';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaReady?: boolean;
};

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.prisma = prisma;
}

let dbConnected = false;
let connectAttemptPromise: Promise<boolean> | null = null;

export async function connectDatabase(): Promise<boolean> {
  if (!env.databaseUrl) {
    dbConnected = false;
    return false;
  }
  if (dbConnected) return true;
  if (connectAttemptPromise) return connectAttemptPromise;

  connectAttemptPromise = prisma
    .$connect()
    .then(() => {
      dbConnected = true;
      console.log('PostgreSQL connected via Prisma ORM.');
      return true;
    })
    .catch((err) => {
      console.warn(
        'PostgreSQL connection failed; using local fallback store.',
        (err as Error).message
      );
      dbConnected = false;
      connectAttemptPromise = null;
      return false;
    });

  return connectAttemptPromise;
}

export function isPostgresConnected(): boolean {
  return dbConnected;
}
