import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../utils/apiResponse';

export interface HttpError extends Error {
  statusCode?: number;
  code?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 404, `API route not found: ${req.method} ${req.originalUrl}`);
}

export function errorHandler(
  err: HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err.code === 'LIMIT_FILE_SIZE') {
    sendError(res, 413, 'Uploaded image exceeds the 5MB size limit.');
    return;
  }
  if (err.message && err.message.includes('Only JPEG, PNG, and WebP images')) {
    sendError(res, 400, err.message);
    return;
  }

  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  const safeMessage =
    statusCode >= 500 ? 'An unexpected server error occurred. Please try again.' : err.message;

  if (statusCode >= 500) {
    console.error('[FashionHub API Error]', err.message);
  }
  sendError(res, statusCode, safeMessage);
}
