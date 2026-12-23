import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import type { AuthenticatedRequest } from '../middleware/auth';
import { signAuthToken } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

export async function register(req: Request, res: Response): Promise<void> {
  const name = sanitizeString(req.body.name, 100);
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const phone = sanitizeString(req.body.phone, 24);
  const address = sanitizeString(req.body.address, 300);

  if (storeService.findUserByEmail(email)) {
    sendError(res, 409, 'An account with this email already exists.');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = storeService.createUser({
    name,
    email,
    password: passwordHash,
    phone,
    address,
    role: 'customer',
  });

  const publicUser = storeService.toPublicUser(user);
  const token = signAuthToken(publicUser);
  sendSuccess(res, 201, 'Account created successfully.', { user: publicUser, token });
}

export async function login(req: Request, res: Response): Promise<void> {
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  // If ADMIN_PASSCODE is configured in env, it overrides any fallback admin credential
  if (env.adminPasscode && (!env.adminEmail || email === env.adminEmail)) {
    const passcodeMatches =
      Buffer.byteLength(password) === Buffer.byteLength(env.adminPasscode) &&
      crypto.timingSafeEqual(Buffer.from(password), Buffer.from(env.adminPasscode));
    if (passcodeMatches) {
      const targetEmail = env.adminEmail || email;
      let adminUser = storeService.findUserByEmail(targetEmail);
      if (!adminUser) {
        const hash = await bcrypt.hash(env.adminPasscode, 10);
        adminUser = storeService.createUser({
          name: 'Store Administrator',
          email: targetEmail,
          password: hash,
          phone: '',
          address: '',
          role: 'admin',
        });
      } else if (adminUser.role !== 'admin') {
        adminUser = storeService.updateUser(adminUser.id, { role: 'admin' }) || adminUser;
      }
      const publicUser = storeService.toPublicUser(adminUser);
      const token = signAuthToken(publicUser);
      sendSuccess(res, 200, 'Signed in successfully.', { user: publicUser, token });
      return;
    }
  }

  const user = storeService.findUserByEmail(email);
  if (!user) {
    sendError(res, 401, 'Invalid email or password.');
    return;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    sendError(res, 401, 'Invalid email or password.');
    return;
  }

  const publicUser = storeService.toPublicUser(user);
  const token = signAuthToken(publicUser);
  sendSuccess(res, 200, 'Signed in successfully.', { user: publicUser, token });
}

export function getProfile(req: AuthenticatedRequest, res: Response): void {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }
  sendSuccess(res, 200, 'Profile loaded.', { user: req.user });
}

export function updateProfile(req: AuthenticatedRequest, res: Response): void {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }

  const name = req.body.name !== undefined ? sanitizeString(req.body.name, 100) : req.user.name;
  const phone = req.body.phone !== undefined ? sanitizeString(req.body.phone, 24) : req.user.phone;
  const address =
    req.body.address !== undefined ? sanitizeString(req.body.address, 300) : req.user.address;

  const updated = storeService.updateUser(req.user.id, { name, phone, address });
  if (!updated) {
    sendError(res, 404, 'User not found.');
    return;
  }
  sendSuccess(res, 200, 'Profile updated successfully.', {
    user: storeService.toPublicUser(updated),
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const user = storeService.findUserByEmail(email);

  if (!user) {
    // Avoid disclosing whether an account exists
    sendSuccess(res, 200, 'If an account matches that email, reset instructions have been prepared.');
    return;
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  storeService.updateUser(user.id, {
    resetTokenHash: tokenHash,
    resetTokenExpiresAt: expiresAt,
  });

  // In production send via email provider; in non-production return token only when email service is absent
  sendSuccess(res, 200, 'Password reset token generated (valid for 15 minutes).', {
    ...(env.nodeEnv !== 'production' ? { resetToken: rawToken, expiresAt } : {}),
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const token = sanitizeString(req.body.token, 128);
  const newPassword = String(req.body.newPassword || '');

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = storeService.findUserByResetTokenHash(tokenHash);
  if (!user) {
    sendError(res, 400, 'Reset token is invalid or has expired.');
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  storeService.updateUser(user.id, {
    password: passwordHash,
    resetTokenHash: null,
    resetTokenExpiresAt: null,
  });

  sendSuccess(res, 200, 'Password has been reset. You may now sign in.');
}

export function getAdminSetupStatus(_req: Request, res: Response): void {
  const configuredViaEnv = Boolean(env.adminPasscode);
  const claimed = storeService.hasAdminUser();
  sendSuccess(res, 200, 'Admin status retrieved.', {
    setupRequired: !configuredViaEnv && !claimed,
    configuredViaEnv,
    claimed,
  });
}

export async function setupInitialAdmin(req: Request, res: Response): Promise<void> {
  if (env.adminPasscode) {
    sendError(res, 403, 'Admin credentials are managed via environment configuration.');
    return;
  }
  if (storeService.hasAdminUser()) {
    sendError(res, 409, 'Initial administrator account has already been claimed.');
    return;
  }

  const name = sanitizeString(req.body.name, 100) || 'Store Administrator';
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  if (storeService.findUserByEmail(email)) {
    sendError(res, 409, 'An account with this email already exists. Choose a different admin email.');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = storeService.createUser({
    name,
    email,
    password: passwordHash,
    phone: sanitizeString(req.body.phone, 24),
    address: '',
    role: 'admin',
  });

  const publicUser = storeService.toPublicUser(admin);
  const token = signAuthToken(publicUser);
  sendSuccess(res, 201, 'Administrator account created and locked successfully.', {
    user: publicUser,
    token,
  });
}
