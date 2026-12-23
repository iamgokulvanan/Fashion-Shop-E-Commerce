import type { Request, Response } from 'express';
import { storeService } from '../services/storeService';
import { sendSuccess } from '../utils/apiResponse';

export function listCategories(_req: Request, res: Response): void {
  const categories = storeService.listCategories();
  sendSuccess(res, 200, 'Categories loaded.', categories);
}
