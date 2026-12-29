import type { Request, Response } from 'express';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { isValidSafeUrl, sanitizeString } from '../utils/security';

export async function listCategories(_req: Request, res: Response): Promise<void> {
  const categories = await storeService.listCategories();
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  sendSuccess(res, 200, 'Categories loaded.', categories);
}

export async function createCategory(req: Request, res: Response): Promise<void> {
  const name = sanitizeString(req.body.name, 80);
  const slug = (sanitizeString(req.body.slug, 60) || name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!slug || !name) {
    sendError(res, 400, 'Category name is required.');
    return;
  }
  const existing = (await storeService.listCategories()).find((c) => c.slug === slug);
  if (existing) {
    sendError(res, 409, `Category "${slug}" already exists.`);
    return;
  }
  const imageRaw = sanitizeString(req.body.image, 300);
  const category = await storeService.createCategory({
    name,
    slug,
    description: sanitizeString(req.body.description, 300),
    image: imageRaw && isValidSafeUrl(imageRaw) ? imageRaw : '/assets/fashionhub/prod-mens-shirt.jpg',
    icon: sanitizeString(req.body.icon, 40) || 'grid',
  });
  sendSuccess(res, 201, 'Category created successfully.', category);
}

export async function deleteCategory(req: Request, res: Response): Promise<void> {
  const result = await storeService.deleteCategory(req.params.id);
  if (!result.ok) {
    sendError(res, 400, result.reason || 'Could not delete category.');
    return;
  }
  sendSuccess(res, 200, 'Category deleted.');
}
