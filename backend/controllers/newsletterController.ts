import type { Request, Response } from 'express';
import { storeService } from '../services/storeService';
import { sendSuccess } from '../utils/apiResponse';
import { sanitizeString } from '../utils/security';

export function subscribeNewsletter(req: Request, res: Response): void {
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const { record, alreadySubscribed } = storeService.subscribeNewsletter(email);
  sendSuccess(
    res,
    alreadySubscribed ? 200 : 201,
    alreadySubscribed
      ? 'You are already subscribed to FashionHub updates.'
      : 'Welcome to FashionHub! You are subscribed to new arrivals and offers.',
    { email: record.email, alreadySubscribed }
  );
}
