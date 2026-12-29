import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

export async function listAddresses(req: AuthenticatedRequest, res: Response): Promise<void> {
  const addresses = await storeService.listAddressesByUser(req.user!.id);
  sendSuccess(res, 200, 'Addresses loaded.', addresses);
}

export async function createAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
  const address = await storeService.createAddress({
    userId: req.user!.id,
    label: sanitizeString(req.body.label, 40) || 'Home',
    fullName: sanitizeString(req.body.fullName, 100),
    phone: sanitizeString(req.body.phone, 24),
    street: sanitizeString(req.body.street, 200),
    city: sanitizeString(req.body.city, 80),
    state: sanitizeString(req.body.state, 80),
    postalCode: sanitizeString(req.body.postalCode, 16),
    country: sanitizeString(req.body.country, 60) || 'India',
    isDefault: Boolean(req.body.isDefault),
  });
  sendSuccess(res, 201, 'Address saved successfully.', address);
}

export async function updateAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (req.body.label !== undefined) patch.label = sanitizeString(req.body.label, 40) || 'Home';
  if (req.body.fullName !== undefined) patch.fullName = sanitizeString(req.body.fullName, 100);
  if (req.body.phone !== undefined) patch.phone = sanitizeString(req.body.phone, 24);
  if (req.body.street !== undefined) patch.street = sanitizeString(req.body.street, 200);
  if (req.body.city !== undefined) patch.city = sanitizeString(req.body.city, 80);
  if (req.body.state !== undefined) patch.state = sanitizeString(req.body.state, 80);
  if (req.body.postalCode !== undefined) patch.postalCode = sanitizeString(req.body.postalCode, 16);
  if (req.body.country !== undefined) patch.country = sanitizeString(req.body.country, 60) || 'India';
  if (req.body.isDefault !== undefined) patch.isDefault = Boolean(req.body.isDefault);

  const updated = await storeService.updateAddress(req.user!.id, req.params.id, patch);
  if (!updated) {
    sendError(res, 404, 'Address not found.');
    return;
  }
  sendSuccess(res, 200, 'Address updated successfully.', updated);
}

export async function deleteAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await storeService.deleteAddress(req.user!.id, req.params.id);
  if (!deleted) {
    sendError(res, 404, 'Address not found.');
    return;
  }
  sendSuccess(res, 200, 'Address removed.');
}
