import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { PublicUser, UserRole } from '../models/types';
import { storeService } from '../services/storeService';
import { sendError } from '../utils/apiResponse';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

interface JwtPayloadShape {
  sub: string;
  role: UserRole;
  email: string;
}

export function signAuthToken(user: PublicUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export function setAuthCookie(res: Response, token: string): void {
  const isProd = env.nodeEnv === 'production';
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  const isProd = env.nodeEnv === 'production';
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });
}

export async function verifyToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookieToken =
    (req as Request & { cookies?: Record<string, string> }).cookies?.[env.cookieName] || '';
  const token = bearerToken || cookieToken;

  if (!token) {
    sendError(res, 401, 'Authentication required. Please sign in.');
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayloadShape;
    const user = await storeService.findUserById(decoded.sub);
    if (!user) {
      sendError(res, 401, 'Account associated with this session no longer exists.');
      return;
    }
    if (user.isBlocked && user.role !== 'admin') {
      sendError(res, 403, 'Your account has been suspended. Please contact customer support.');
      return;
    }
    req.user = storeService.toPublicUser(user);
    next();
  } catch {
    sendError(res, 401, 'Session expired or invalid token. Please sign in again.');
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 401, 'Authentication required.');
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      sendError(res, 403, 'You do not have permission to perform this action.');
      return;
    }
    if (
      allowedRoles.includes('admin') &&
      env.adminEmail &&
      req.user.email.toLowerCase() !== env.adminEmail
    ) {
      sendError(res, 403, 'Admin access is restricted to the authorized owner email only.');
      return;
    }
    next();
  };
}
