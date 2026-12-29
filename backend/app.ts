import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import { connectDatabase } from './config/db';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimiter';
import { UPLOADS_DIR } from './middleware/upload';
import apiRoutes from './routes/index';
import { resolveSafePath, stripMongoOperators } from './utils/security';

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers compatible with embedded preview iframe
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    })
  );

  // Scoped CORS configuration (supports Vercel frontend -> Render backend with cookies)
  const allowedOrigins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    ...(env.frontendUrl
      ? env.frontendUrl
          .split(',')
          .map((u) => u.trim().replace(/\/$/, ''))
          .filter(Boolean)
      : []),
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.has(origin) ||
          origin.endsWith('.run.app') ||
          origin.endsWith('.vercel.app')
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature', 'X-Razorpay-Event-Id'],
    })
  );

  app.use(cookieParser());

  // Preserve raw body for Razorpay webhook HMAC verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if ((req.url || '').includes('/payments/webhook')) {
          (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Strip potentially unsafe operator/dotted keys from request bodies/queries
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = stripMongoOperators(req.query);
    }
    next();
  });

  // Ensure PostgreSQL Prisma connection is ready on serverless/cold starts
  app.use('/api', async (_req, _res, next) => {
    try {
      await connectDatabase();
    } catch {
      // Fallback store handles requests when DATABASE_URL is unconfigured/unreachable
    }
    next();
  });

  // Confined static serving for validated uploaded images
  app.get('/uploads/:filename', (req, res) => {
    const safePath = resolveSafePath(UPLOADS_DIR, req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ success: false, message: 'Uploaded asset not found.' });
      return;
    }
    res.sendFile(safePath);
  });

  // Rate-limited API router
  app.use('/api', apiLimiter, apiRoutes);
  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
