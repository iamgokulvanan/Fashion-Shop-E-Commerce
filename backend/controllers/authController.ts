import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import type { AuthenticatedRequest } from '../middleware/auth';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

function isDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string | number }).code;
  return code === 11000 || code === 'P2002';
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const name = sanitizeString(req.body.name, 100);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    const phone = sanitizeString(req.body.phone, 24);
    const address = sanitizeString(req.body.address, 300);

    if (await storeService.findUserByEmail(email)) {
      sendError(res, 409, 'An account with this email already exists. Try signing in instead.');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await storeService.createUser({
      name,
      email,
      password: passwordHash,
      phone,
      address,
      role: 'customer',
    });

    const publicUser = storeService.toPublicUser(user);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 201, 'Account created successfully.', { user: publicUser, token });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      sendError(res, 409, 'An account with this email already exists. Try signing in instead.');
      return;
    }
    sendError(res, 500, 'Could not create account. Please try again.');
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');

    if (env.adminPasscode && email === env.adminEmail) {
      const passcodeMatches =
        Buffer.byteLength(password) === Buffer.byteLength(env.adminPasscode) &&
        crypto.timingSafeEqual(Buffer.from(password), Buffer.from(env.adminPasscode));
      if (passcodeMatches) {
        const targetEmail = env.adminEmail;
        let adminUser = await storeService.findUserByEmail(targetEmail);
        if (!adminUser) {
          const hash = await bcrypt.hash(env.adminPasscode, 10);
          adminUser = await storeService.createUser({
            name: 'Store Administrator',
            email: targetEmail,
            password: hash,
            phone: '',
            address: '',
            role: 'admin',
          });
        } else if (adminUser.role !== 'admin') {
          adminUser = (await storeService.updateUser(adminUser.id, { role: 'admin' })) || adminUser;
        }
        const publicUser = storeService.toPublicUser(adminUser);
        const token = signAuthToken(publicUser);
        setAuthCookie(res, token);
        sendSuccess(res, 200, 'Signed in successfully.', { user: publicUser, token });
        return;
      }
    }

    const user = await storeService.findUserByEmail(email);
    if (!user) {
      sendError(res, 401, 'Invalid email or password.');
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      sendError(res, 401, 'Invalid email or password.');
      return;
    }

    if (user.isBlocked && user.role !== 'admin') {
      sendError(res, 403, 'Your account has been suspended by the store administrator.');
      return;
    }

    // Enforce single authorized admin email
    if (env.adminEmail && user.email.toLowerCase() === env.adminEmail && user.role !== 'admin') {
      const promoted = await storeService.updateUser(user.id, { role: 'admin' });
      if (promoted) user.role = promoted.role;
    } else if (env.adminEmail && user.email.toLowerCase() !== env.adminEmail && user.role === 'admin') {
      const demoted = await storeService.updateUser(user.id, { role: 'customer' });
      if (demoted) user.role = demoted.role;
    }

    const publicUser = storeService.toPublicUser(user);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 200, 'Signed in successfully.', { user: publicUser, token });
  } catch {
    sendError(res, 500, 'Unable to sign in right now. Please try again.');
  }
}

export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  sendSuccess(res, 200, 'Signed out successfully.');
}

export function getProfile(req: AuthenticatedRequest, res: Response): void {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }
  sendSuccess(res, 200, 'Profile loaded.', { user: req.user });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }

  try {
    const name = req.body.name !== undefined ? sanitizeString(req.body.name, 100) : req.user.name;
    const phone = req.body.phone !== undefined ? sanitizeString(req.body.phone, 24) : req.user.phone;
    const address =
      req.body.address !== undefined ? sanitizeString(req.body.address, 300) : req.user.address;

    const updated = await storeService.updateUser(req.user.id, { name, phone, address });
    if (!updated) {
      sendError(res, 404, 'User not found.');
      return;
    }
    sendSuccess(res, 200, 'Profile updated successfully.', {
      user: storeService.toPublicUser(updated),
    });
  } catch {
    sendError(res, 500, 'Could not update profile. Please try again.');
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    sendError(res, 401, 'Authentication required.');
    return;
  }

  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    const user = await storeService.findUserById(req.user.id);
    if (!user) {
      sendError(res, 404, 'User not found.');
      return;
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      sendError(res, 400, 'Current password is incorrect.');
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await storeService.updateUser(user.id, { password: passwordHash });
    sendSuccess(res, 200, 'Password updated successfully.');
  } catch {
    sendError(res, 500, 'Could not change password. Please try again.');
  }
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const user = await storeService.findUserByEmail(email);

    if (!user) {
      sendSuccess(res, 200, 'If an account matches that email, reset instructions have been prepared.');
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await storeService.updateUser(user.id, {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt,
    });

    sendSuccess(res, 200, 'Password reset token generated (valid for 15 minutes).', {
      ...(env.nodeEnv !== 'production' ? { resetToken: rawToken, expiresAt } : {}),
    });
  } catch {
    sendError(res, 500, 'Could not process password reset request.');
  }
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  try {
    const token = sanitizeString(req.body.token, 128);
    const newPassword = String(req.body.newPassword || '');

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await storeService.findUserByResetTokenHash(tokenHash);
    if (!user) {
      sendError(res, 400, 'Reset token is invalid or has expired.');
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await storeService.updateUser(user.id, {
      password: passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    });

    sendSuccess(res, 200, 'Password has been reset. You may now sign in.');
  } catch {
    sendError(res, 500, 'Could not reset password. Please try again.');
  }
}

export async function getAdminSetupStatus(_req: Request, res: Response): Promise<void> {
  try {
    const configuredViaEnv = Boolean(env.adminPasscode);
    const claimed = await storeService.hasAdminUser();
    sendSuccess(res, 200, 'Admin status retrieved.', {
      setupRequired: !configuredViaEnv && !claimed,
      configuredViaEnv,
      claimed,
    });
  } catch {
    sendSuccess(res, 200, 'Admin status retrieved.', {
      setupRequired: false,
      configuredViaEnv: Boolean(env.adminPasscode),
      claimed: false,
    });
  }
}

export async function setupInitialAdmin(req: Request, res: Response): Promise<void> {
  try {
    if (env.adminPasscode) {
      sendError(res, 403, 'Admin credentials are managed via environment configuration.');
      return;
    }
    if (await storeService.hasAdminUser()) {
      sendError(res, 409, 'Initial administrator account has already been claimed.');
      return;
    }

    const name = sanitizeString(req.body.name, 100) || 'Store Administrator';
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');

    if (env.adminEmail && email !== env.adminEmail) {
      sendError(res, 403, 'Only the authorized store owner email can claim admin access.');
      return;
    }

    if (await storeService.findUserByEmail(email)) {
      sendError(res, 409, 'An account with this email already exists. Choose a different admin email.');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await storeService.createUser({
      name,
      email,
      password: passwordHash,
      phone: sanitizeString(req.body.phone, 24),
      address: '',
      role: 'admin',
    });

    const publicUser = storeService.toPublicUser(admin);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 201, 'Administrator account created and locked successfully.', {
      user: publicUser,
      token,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      sendError(res, 409, 'An account with this email already exists.');
      return;
    }
    sendError(res, 500, 'Could not complete admin setup.');
  }
}
