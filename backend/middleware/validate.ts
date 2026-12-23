import type { NextFunction, Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { sendError } from '../utils/apiResponse';

export function validateRequest(req: Request, res: Response, next: NextFunction): void {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((e) => ({
      field: 'path' in e ? String(e.path) : undefined,
      message: String(e.msg),
    }));
    sendError(res, 400, errors[0]?.message || 'Validation failed.', errors);
    return;
  }
  next();
}
