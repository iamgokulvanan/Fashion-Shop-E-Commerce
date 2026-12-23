import type { Response } from 'express';

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: Record<string, unknown>;
  errors?: Array<{ field?: string; message: string }>;
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data?: T,
  meta?: Record<string, unknown>
): Response {
  const payload: ApiEnvelope<T> = {
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
    ...(meta !== undefined ? { meta } : {}),
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors?: Array<{ field?: string; message: string }>
): Response {
  const payload: ApiEnvelope = {
    success: false,
    message,
    ...(errors && errors.length ? { errors } : {}),
  };
  return res.status(statusCode).json(payload);
}
