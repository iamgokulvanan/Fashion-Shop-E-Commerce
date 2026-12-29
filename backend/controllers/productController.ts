import type { Request, Response } from 'express';
import { uploadProductImage } from '../services/mediaService';
import { storeService } from '../services/storeService';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { getEffectivePrice } from '../utils/pricing';
import { isValidSafeUrl, sanitizeString } from '../utils/security';

function parseStringArray(input: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(input)) {
    return input
      .map((item) => sanitizeString(String(item), 60))
      .filter(Boolean);
  }
  if (typeof input === 'string' && input.trim()) {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => sanitizeString(String(item), 60)).filter(Boolean);
      }
    } catch {
      return input
        .split(',')
        .map((s) => sanitizeString(s, 60))
        .filter(Boolean);
    }
  }
  return fallback;
}

export async function listProducts(req: Request, res: Response): Promise<void> {
  const query = sanitizeString(req.query.search || req.query.q, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 60).toLowerCase();
  const size = sanitizeString(req.query.size, 30).toLowerCase();
  const sort = sanitizeString(req.query.sort, 40).toLowerCase();
  const offersOnly = req.query.offers === 'true';
  const trendingOnly = req.query.trending === 'true';
  const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : NaN;
  const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : NaN;
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(String(req.query.limit || '12'), 10) || 12));

  let items = [...(await storeService.listProducts())];

  if (query) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query)
    );
  }

  if (category && category !== 'all') {
    if (category === 'offers') {
      items = items.filter((p) => typeof p.discountPrice === 'number' && p.discountPrice < p.price);
    } else {
      items = items.filter((p) => p.category.toLowerCase() === category);
    }
  }

  if (offersOnly) {
    items = items.filter((p) => typeof p.discountPrice === 'number' && p.discountPrice < p.price);
  }

  if (trendingOnly) {
    items = items.filter((p) => p.trending);
  }

  if (size) {
    items = items.filter((p) => p.sizes.some((s) => s.toLowerCase() === size));
  }

  if (!Number.isNaN(minPrice)) {
    items = items.filter((p) => getEffectivePrice(p) >= minPrice);
  }

  if (!Number.isNaN(maxPrice)) {
    items = items.filter((p) => getEffectivePrice(p) <= maxPrice);
  }

  switch (sort) {
    case 'price_asc':
      items.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case 'price_desc':
      items.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case 'rating':
    case 'popular':
      items.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'newest':
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    default:
      items.sort(
        (a, b) =>
          Number(Boolean(b.trending)) - Number(Boolean(a.trending)) ||
          b.reviewCount - a.reviewCount
      );
      break;
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const paginated = items.slice(start, start + limit);

  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=180');
  sendSuccess(res, 200, 'Products fetched successfully.', paginated, {
    total,
    page,
    limit,
    totalPages,
  });
}

export async function searchProducts(req: Request, res: Response): Promise<void> {
  req.query.search = req.query.q || req.query.search || '';
  await listProducts(req, res);
}

export async function getProductsByCategory(req: Request, res: Response): Promise<void> {
  req.query.category = req.params.category;
  await listProducts(req, res);
}

export async function getProductById(req: Request, res: Response): Promise<void> {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  const reviews = await storeService.listReviewsByProduct(product.id);
  sendSuccess(res, 200, 'Product retrieved.', { ...product, reviews });
}

export async function createProduct(req: Request, res: Response): Promise<void> {
  const name = sanitizeString(req.body.name, 140);
  const description = sanitizeString(req.body.description, 2000);
  const category = sanitizeString(req.body.category, 60).toLowerCase();
  const brand = sanitizeString(req.body.brand, 80) || 'FashionHub Studio';
  const price = Number(req.body.price);
  const discountPrice =
    req.body.discountPrice !== undefined &&
    req.body.discountPrice !== '' &&
    req.body.discountPrice !== null
      ? Number(req.body.discountPrice)
      : null;
  const stock = Math.max(0, Math.floor(Number(req.body.stock) || 0));
  const sizes = parseStringArray(req.body.sizes, ['S', 'M', 'L', 'XL']);
  const colors = parseStringArray(req.body.colors, ['Black']);

  if (discountPrice !== null && discountPrice >= price) {
    sendError(res, 400, 'Discount price must be less than the regular price.');
    return;
  }

  const uploadedImages: string[] = [];
  const files = (req.files as Express.Multer.File[]) || (req.file ? [req.file] : []);
  for (const file of files) {
    const uploaded = await uploadProductImage(file);
    uploadedImages.push(uploaded.url);
  }

  const bodyImages = parseStringArray(req.body.images).filter(isValidSafeUrl);
  const images = uploadedImages.length > 0 ? [...uploadedImages, ...bodyImages] : bodyImages;

  const product = await storeService.createProduct({
    name,
    description,
    price,
    discountPrice,
    category,
    brand,
    images: images.length > 0 ? images : ['/assets/fashionhub/prod-mens-shirt.jpg'],
    sizes: sizes.length > 0 ? sizes : ['One Size'],
    colors: colors.length > 0 ? colors : ['Black'],
    stock,
    featured: req.body.featured === true || req.body.featured === 'true',
    trending: req.body.trending === true || req.body.trending === 'true',
    newArrival: req.body.newArrival === true || req.body.newArrival === 'true',
    bestSeller: req.body.bestSeller === true || req.body.bestSeller === 'true',
  });

  sendSuccess(res, 201, 'Product created successfully.', product);
}

export async function updateProduct(req: Request, res: Response): Promise<void> {
  const existing = await storeService.findProductById(req.params.id);
  if (!existing) {
    sendError(res, 404, 'Product not found.');
    return;
  }

  const patch: Record<string, unknown> = {};
  if (req.body.name !== undefined) patch.name = sanitizeString(req.body.name, 140);
  if (req.body.description !== undefined)
    patch.description = sanitizeString(req.body.description, 2000);
  if (req.body.category !== undefined)
    patch.category = sanitizeString(req.body.category, 60).toLowerCase();
  if (req.body.brand !== undefined) patch.brand = sanitizeString(req.body.brand, 80);
  if (req.body.price !== undefined) patch.price = Number(req.body.price);
  if (req.body.discountPrice !== undefined) {
    patch.discountPrice =
      req.body.discountPrice === '' || req.body.discountPrice === null
        ? null
        : Number(req.body.discountPrice);
  }
  if (req.body.stock !== undefined)
    patch.stock = Math.max(0, Math.floor(Number(req.body.stock)));
  if (req.body.sizes !== undefined) patch.sizes = parseStringArray(req.body.sizes, existing.sizes);
  if (req.body.colors !== undefined)
    patch.colors = parseStringArray(req.body.colors, existing.colors);
  if (req.body.featured !== undefined)
    patch.featured = req.body.featured === true || req.body.featured === 'true';
  if (req.body.trending !== undefined)
    patch.trending = req.body.trending === true || req.body.trending === 'true';
  if (req.body.newArrival !== undefined)
    patch.newArrival = req.body.newArrival === true || req.body.newArrival === 'true';
  if (req.body.bestSeller !== undefined)
    patch.bestSeller = req.body.bestSeller === true || req.body.bestSeller === 'true';

  const finalPrice = typeof patch.price === 'number' ? patch.price : existing.price;
  const finalDiscount =
    patch.discountPrice !== undefined
      ? (patch.discountPrice as number | null)
      : existing.discountPrice;
  if (typeof finalDiscount === 'number' && finalDiscount >= finalPrice) {
    sendError(res, 400, 'Discount price must be less than the regular price.');
    return;
  }

  const files = (req.files as Express.Multer.File[]) || (req.file ? [req.file] : []);
  if (files.length > 0) {
    const uploadedUrls: string[] = [];
    for (const file of files) {
      const uploaded = await uploadProductImage(file);
      uploadedUrls.push(uploaded.url);
    }
    patch.images = [...uploadedUrls, ...existing.images].slice(0, 6);
  } else if (req.body.images !== undefined) {
    const parsed = parseStringArray(req.body.images).filter(isValidSafeUrl);
    if (parsed.length > 0) patch.images = parsed;
  }

  const updated = await storeService.updateProduct(req.params.id, patch);
  sendSuccess(res, 200, 'Product updated successfully.', updated);
}

export async function deleteProduct(req: Request, res: Response): Promise<void> {
  const deleted = await storeService.deleteProduct(req.params.id);
  if (!deleted) {
    sendError(res, 404, 'Product not found.');
    return;
  }
  sendSuccess(res, 200, 'Product deleted successfully.');
}
