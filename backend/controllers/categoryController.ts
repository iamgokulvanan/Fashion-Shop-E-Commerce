import type { Request, Response } from 'express';
import { storeService } from '../services/storeService';
import { sendSuccess } from '../utils/apiResponse';

export async function listCategories(_req: Request, res: Response): Promise<void> {
  const categories = await storeService.listCategories();
  sendSuccess(res, 200, 'Categories loaded.', categories);
}
