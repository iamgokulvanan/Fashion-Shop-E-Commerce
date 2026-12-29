import { PrismaClient } from '@prisma/client';
import { env } from './env';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

let prismaInstance: PrismaClient | null = globalForPrisma.prisma || null;

export function getPrisma(): PrismaClient | null {
  if (!env.databaseUrl) return null;
  if (!prismaInstance) {
    try {
      prismaInstance = new PrismaClient({
        log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
      });
      if (env.nodeEnv !== 'production') {
        globalForPrisma.prisma = prismaInstance;
      }
    } catch (err) {
      console.warn('Could not initialize PrismaClient:', (err as Error).message);
      return null;
    }
  }
  return prismaInstance;
}

// Keep `prisma` export for scripts/seed compatibility (only connects when used)
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    if (!client) {
      throw new Error('DATABASE_URL is not configured.');
    }
    const value = (client as unknown as Record<PropertyKey, unknown>)[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

let dbConnected = false;
let connectAttemptPromise: Promise<boolean> | null = null;

export async function connectDatabase(): Promise<boolean> {
  if (!env.databaseUrl) {
    dbConnected = false;
    return false;
  }
  const client = getPrisma();
  if (!client) {
    dbConnected = false;
    return false;
  }
  if (dbConnected) return true;
  if (connectAttemptPromise) return connectAttemptPromise;

  connectAttemptPromise = client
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
