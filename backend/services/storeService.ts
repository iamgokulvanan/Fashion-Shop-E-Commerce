import fs from 'fs';
import os from 'os';
import path from 'path';
import type { OrderStatus as PrismaOrderStatus } from '@prisma/client';
import { isPostgresConnected, prisma } from '../config/prisma';
import type {
  AddressRecord,
  CartRecord,
  CategoryRecord,
  CouponRecord,
  CouponUsageRecord,
  NewsletterRecord,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentEventRecord,
  PaymentRecord,
  ProductRecord,
  PublicUser,
  ReviewRecord,
  ShippingAddress,
  StoreDatabase,
  UserRecord,
  WishlistRecord,
} from '../models/types';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_REVIEWS } from '../utils/seedData';
import { generateId } from '../utils/security';

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'fashionhub-data')
  : path.resolve(process.cwd(), 'backend/data');
const DB_FILE = path.join(DATA_DIR, 'fashionhub-db.json');

function createStarterCoupons(): CouponRecord[] {
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const now = new Date().toISOString();
  return [
    {
      id: 'cpn_welcome10',
      code: 'WELCOME10',
      description: '10% off your first FashionHub order (up to ₹500).',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscount: 500,
      usageLimit: 500,
      perUserLimit: 1,
      usedCount: 0,
      active: true,
      expiresAt: nextYear.toISOString(),
      createdAt: now,
    },
    {
      id: 'cpn_save250',
      code: 'SAVE250',
      description: 'Flat ₹250 off on orders above ₹1,999.',
      discountType: 'fixed',
      discountValue: 250,
      minOrderAmount: 1999,
      maxDiscount: null,
      usageLimit: 300,
      perUserLimit: 2,
      usedCount: 0,
      active: true,
      expiresAt: nextYear.toISOString(),
      createdAt: now,
    },
  ];
}

function createDefaultDb(): StoreDatabase {
  return {
    users: [],
    categories: [...SEED_CATEGORIES],
    products: [...SEED_PRODUCTS],
    carts: [],
    wishlists: [],
    addresses: [],
    orders: [],
    payments: [],
    reviews: [...SEED_REVIEWS],
    coupons: createStarterCoupons(),
    couponUsages: [],
    newsletter: [],
    paymentEvents: [],
  };
}

function mapPrismaUser(u: {
  id: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  role: 'customer' | 'admin';
  isBlocked: boolean;
  resetTokenHash: string | null;
  resetTokenExpiresAt: Date | null;
  createdAt: Date;
}): UserRecord {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    password: u.password,
    phone: u.phone,
    address: u.address,
    role: u.role,
    isBlocked: Boolean(u.isBlocked),
    resetTokenHash: u.resetTokenHash,
    resetTokenExpiresAt: u.resetTokenExpiresAt ? u.resetTokenExpiresAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  };
}

function mapPrismaProduct(p: {
  id: string;
  name: string;
  description: string;
  price: number;
  discountPrice: number | null;
  categoryId: string;
  categorySlug: string;
  brand: string;
  sizes: string[];
  colors: string[];
  stock: number;
  rating: number;
  reviewCount: number;
  featured: boolean;
  trending: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  createdAt: Date;
  images: Array<{ url: string; sortOrder: number }>;
}): ProductRecord {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    discountPrice: p.discountPrice,
    category: p.categorySlug,
    categoryId: p.categoryId,
    brand: p.brand,
    images: [...p.images].sort((a, b) => a.sortOrder - b.sortOrder).map((img) => img.url),
    sizes: p.sizes,
    colors: p.colors,
    stock: p.stock,
    rating: p.rating,
    reviewCount: p.reviewCount,
    featured: p.featured,
    trending: p.trending,
    newArrival: p.newArrival,
    bestSeller: p.bestSeller,
    createdAt: p.createdAt.toISOString(),
  };
}

function mapPrismaOrder(o: {
  id: string;
  orderNumber: string;
  userId: string;
  shippingAddress: unknown;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  orderStatus: PrismaOrderStatus;
  razorpayOrderId: string | null;
  razorpayPayId: string | null;
  stockDeducted: boolean;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    productId: string;
    name: string;
    brand: string;
    image: string;
    unitPrice: number;
    quantity: number;
    selectedSize: string;
    selectedColor: string;
  }>;
}): OrderRecord {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    userId: o.userId,
    products: o.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      brand: item.brand,
      image: item.image,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
    })),
    shippingAddress: o.shippingAddress as ShippingAddress,
    subtotal: o.subtotal,
    discountAmount: o.discountAmount,
    couponCode: o.couponCode,
    shippingFee: o.shippingFee,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus as OrderStatus,
    razorpayOrderId: o.razorpayOrderId,
    razorpayPaymentId: o.razorpayPayId,
    stockDeducted: o.stockDeducted,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

function mapPrismaAddress(a: {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): AddressRecord {
  return {
    id: a.id,
    userId: a.userId,
    label: a.label,
    fullName: a.fullName,
    phone: a.phone,
    street: a.street,
    city: a.city,
    state: a.state,
    postalCode: a.postalCode,
    country: a.country,
    isDefault: a.isDefault,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

function mapPrismaCoupon(c: {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
  expiresAt: Date | null;
  createdAt: Date;
}): CouponRecord {
  return {
    id: c.id,
    code: c.code,
    description: c.description,
    discountType: c.discountType,
    discountValue: c.discountValue,
    minOrderAmount: c.minOrderAmount,
    maxDiscount: c.maxDiscount,
    usageLimit: c.usageLimit,
    perUserLimit: c.perUserLimit,
    usedCount: c.usedCount,
    active: c.active,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
  };
}

function mapPrismaReview(r: {
  id: string;
  userId: string;
  userName: string;
  productId: string;
  orderId: string | null;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: Date;
}): ReviewRecord {
  return {
    id: r.id,
    userId: r.userId,
    userName: r.userName,
    productId: r.productId,
    orderId: r.orderId,
    rating: r.rating,
    comment: r.comment,
    verifiedPurchase: r.verifiedPurchase,
    createdAt: r.createdAt.toISOString(),
  };
}

class StoreService {
  private db: StoreDatabase;
  private writeChain: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.loadLocal();
  }

  private loadLocal(): StoreDatabase {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : [...SEED_CATEGORIES],
          products:
            Array.isArray(parsed.products) && parsed.products.length > 0
              ? parsed.products
              : [...SEED_PRODUCTS],
          carts: Array.isArray(parsed.carts) ? parsed.carts : [],
          wishlists: Array.isArray(parsed.wishlists) ? parsed.wishlists : [],
          addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
          orders: Array.isArray(parsed.orders)
            ? parsed.orders.map((o) => ({
                ...o,
                discountAmount: typeof o.discountAmount === 'number' ? o.discountAmount : 0,
              }))
            : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [...SEED_REVIEWS],
          coupons:
            Array.isArray(parsed.coupons) && parsed.coupons.length > 0
              ? parsed.coupons
              : createStarterCoupons(),
          couponUsages: Array.isArray(parsed.couponUsages) ? parsed.couponUsages : [],
          newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
          paymentEvents: Array.isArray(parsed.paymentEvents) ? parsed.paymentEvents : [],
        };
      }
    } catch (err) {
      console.warn('Could not read local store; initializing seed data.', (err as Error).message);
    }
    const fresh = createDefaultDb();
    this.persistSync(fresh);
    return fresh;
  }

  private persistSync(snapshot: StoreDatabase): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.warn('Could not persist local store snapshot:', (err as Error).message);
    }
  }

  private persist(): void {
    const serialized = JSON.stringify(this.db, null, 2);
    this.writeChain = this.writeChain
      .then(async () => {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const tmp = `${DB_FILE}.tmp`;
        await fs.promises.writeFile(tmp, serialized, 'utf8');
        await fs.promises.rename(tmp, DB_FILE);
      })
      .catch((err) => {
        console.warn('Store write error:', (err as Error).message);
      });
  }

  toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      isBlocked: Boolean(user.isBlocked),
      createdAt: user.createdAt,
    };
  }

  // ---- Users ----
  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    const normalized = email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const user = await prisma.user.findUnique({ where: { email: normalized } });
      return user ? mapPrismaUser(user) : undefined;
    }
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  async findUserById(id: string): Promise<UserRecord | undefined> {
    if (isPostgresConnected()) {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? mapPrismaUser(user) : undefined;
    }
    return this.db.users.find((u) => u.id === id);
  }

  async hasAdminUser(): Promise<boolean> {
    if (isPostgresConnected()) {
      const count = await prisma.user.count({ where: { role: 'admin' } });
      return count > 0;
    }
    return this.db.users.some((u) => u.role === 'admin');
  }

  async listUsers(): Promise<PublicUser[]> {
    if (isPostgresConnected()) {
      const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
      return users.map((u) => this.toPublicUser(mapPrismaUser(u)));
    }
    return this.db.users.map((u) => this.toPublicUser(u));
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const created = await prisma.user.create({
        data: {
          name: input.name,
          email,
          password: input.password,
          phone: input.phone || '',
          address: input.address || '',
          role: input.role,
          resetTokenHash: input.resetTokenHash ?? null,
          resetTokenExpiresAt: input.resetTokenExpiresAt
            ? new Date(input.resetTokenExpiresAt)
            : null,
        },
      });
      return mapPrismaUser(created);
    }
    const record: UserRecord = {
      ...input,
      id: generateId('usr'),
      email,
      createdAt: new Date().toISOString(),
    };
    this.db.users.push(record);
    this.persist();
    return record;
  }

  async updateUser(
    id: string,
    patch: Partial<Omit<UserRecord, 'id' | 'createdAt'>>
  ): Promise<UserRecord | null> {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.user.update({
          where: { id },
          data: {
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.email !== undefined ? { email: patch.email.trim().toLowerCase() } : {}),
            ...(patch.password !== undefined ? { password: patch.password } : {}),
            ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
            ...(patch.address !== undefined ? { address: patch.address } : {}),
            ...(patch.role !== undefined ? { role: patch.role } : {}),
            ...(patch.isBlocked !== undefined ? { isBlocked: patch.isBlocked } : {}),
            ...(patch.resetTokenHash !== undefined
              ? { resetTokenHash: patch.resetTokenHash }
              : {}),
            ...(patch.resetTokenExpiresAt !== undefined
              ? {
                  resetTokenExpiresAt: patch.resetTokenExpiresAt
                    ? new Date(patch.resetTokenExpiresAt)
                    : null,
                }
              : {}),
          },
        });
        return mapPrismaUser(updated);
      } catch {
        return null;
      }
    }
    const idx = this.db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.db.users[idx] = { ...this.db.users[idx], ...patch };
    this.persist();
    return this.db.users[idx];
  }

  async deleteUser(id: string): Promise<boolean> {
    if (isPostgresConnected()) {
      try {
        await prisma.user.delete({ where: { id } });
        return true;
      } catch {
        return false;
      }
    }
    const before = this.db.users.length;
    this.db.users = this.db.users.filter((u) => u.id !== id);
    if (this.db.users.length === before) return false;
    this.db.carts = this.db.carts.filter((c) => c.userId !== id);
    this.db.wishlists = this.db.wishlists.filter((w) => w.userId !== id);
    this.db.addresses = this.db.addresses.filter((a) => a.userId !== id);
    this.persist();
    return true;
  }

  async findUserByResetTokenHash(tokenHash: string): Promise<UserRecord | undefined> {
    const now = new Date();
    if (isPostgresConnected()) {
      const user = await prisma.user.findFirst({
        where: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: { gt: now },
        },
      });
      return user ? mapPrismaUser(user) : undefined;
    }
    return this.db.users.find(
      (u) =>
        u.resetTokenHash === tokenHash &&
        u.resetTokenExpiresAt &&
        new Date(u.resetTokenExpiresAt).getTime() > now.getTime()
    );
  }

  // ---- Categories ----
  async listCategories(): Promise<CategoryRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.category.findMany({ orderBy: { name: 'asc' } });
      return rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image: c.image,
        icon: c.icon,
      }));
    }
    return this.db.categories;
  }

  async createCategory(input: Omit<CategoryRecord, 'id'>): Promise<CategoryRecord> {
    const slug = input.slug.trim().toLowerCase();
    if (isPostgresConnected()) {
      const created = await prisma.category.create({
        data: {
          slug,
          name: input.name,
          description: input.description || '',
          image: input.image || '',
          icon: input.icon || 'grid',
        },
      });
      return {
        id: created.id,
        slug: created.slug,
        name: created.name,
        description: created.description,
        image: created.image,
        icon: created.icon,
      };
    }
    const record: CategoryRecord = { ...input, id: generateId('cat'), slug };
    this.db.categories.push(record);
    this.persist();
    return record;
  }

  async deleteCategory(id: string): Promise<{ ok: boolean; reason?: string }> {
    if (isPostgresConnected()) {
      const productCount = await prisma.product.count({ where: { categoryId: id } });
      if (productCount > 0) {
        return { ok: false, reason: 'Cannot delete a category that still has products.' };
      }
      try {
        await prisma.category.delete({ where: { id } });
        return { ok: true };
      } catch {
        return { ok: false, reason: 'Category not found.' };
      }
    }
    const cat = this.db.categories.find((c) => c.id === id);
    if (!cat) return { ok: false, reason: 'Category not found.' };
    if (this.db.products.some((p) => p.category === cat.slug)) {
      return { ok: false, reason: 'Cannot delete a category that still has products.' };
    }
    this.db.categories = this.db.categories.filter((c) => c.id !== id);
    this.persist();
    return { ok: true };
  }

  // ---- Products ----
  async listProducts(): Promise<ProductRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.product.findMany({
        include: { images: true },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(mapPrismaProduct);
    }
    return this.db.products;
  }

  async getProductMap(): Promise<Map<string, ProductRecord>> {
    const products = await this.listProducts();
    return new Map(products.map((p) => [p.id, p]));
  }

  async findProductById(id: string): Promise<ProductRecord | undefined> {
    if (isPostgresConnected()) {
      const row = await prisma.product.findUnique({
        where: { id },
        include: { images: true },
      });
      return row ? mapPrismaProduct(row) : undefined;
    }
    return this.db.products.find((p) => p.id === id);
  }

  async createProduct(
    input: Omit<ProductRecord, 'id' | 'createdAt' | 'rating' | 'reviewCount'>
  ): Promise<ProductRecord> {
    const slug = input.category.trim().toLowerCase();
    if (isPostgresConnected()) {
      let category = await prisma.category.findUnique({ where: { slug } });
      if (!category) {
        category = await prisma.category.create({
          data: {
            slug,
            name: slug.charAt(0).toUpperCase() + slug.slice(1),
            description: `${slug} collection`,
            image: input.images[0] || '',
            icon: 'grid',
          },
        });
      }
      const created = await prisma.product.create({
        data: {
          name: input.name,
          description: input.description,
          price: input.price,
          discountPrice: input.discountPrice ?? null,
          categoryId: category.id,
          categorySlug: category.slug,
          brand: input.brand,
          sizes: input.sizes,
          colors: input.colors,
          stock: input.stock,
          featured: Boolean(input.featured),
          trending: Boolean(input.trending),
          newArrival: Boolean(input.newArrival),
          bestSeller: Boolean(input.bestSeller),
          images: {
            create: input.images.map((url, idx) => ({ url, sortOrder: idx })),
          },
        },
        include: { images: true },
      });
      return mapPrismaProduct(created);
    }
    const record: ProductRecord = {
      ...input,
      id: generateId('prod'),
      category: slug,
      rating: 0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.db.products.unshift(record);
    this.persist();
    return record;
  }

  async updateProduct(
    id: string,
    patch: Partial<Omit<ProductRecord, 'id' | 'createdAt'>>
  ): Promise<ProductRecord | null> {
    if (isPostgresConnected()) {
      try {
        let categoryUpdate: { categoryId?: string; categorySlug?: string } = {};
        if (patch.category) {
          const slug = patch.category.trim().toLowerCase();
          let cat = await prisma.category.findUnique({ where: { slug } });
          if (!cat) {
            cat = await prisma.category.create({
              data: { slug, name: slug.charAt(0).toUpperCase() + slug.slice(1) },
            });
          }
          categoryUpdate = { categoryId: cat.id, categorySlug: cat.slug };
        }
        const updated = await prisma.product.update({
          where: { id },
          data: {
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.description !== undefined ? { description: patch.description } : {}),
            ...(patch.price !== undefined ? { price: patch.price } : {}),
            ...(patch.discountPrice !== undefined ? { discountPrice: patch.discountPrice } : {}),
            ...(patch.brand !== undefined ? { brand: patch.brand } : {}),
            ...(patch.sizes !== undefined ? { sizes: patch.sizes } : {}),
            ...(patch.colors !== undefined ? { colors: patch.colors } : {}),
            ...(patch.stock !== undefined ? { stock: patch.stock } : {}),
            ...(patch.featured !== undefined ? { featured: patch.featured } : {}),
            ...(patch.trending !== undefined ? { trending: patch.trending } : {}),
            ...(patch.newArrival !== undefined ? { newArrival: patch.newArrival } : {}),
            ...(patch.bestSeller !== undefined ? { bestSeller: patch.bestSeller } : {}),
            ...categoryUpdate,
            ...(patch.images !== undefined
              ? {
                  images: {
                    deleteMany: {},
                    create: patch.images.map((url, idx) => ({ url, sortOrder: idx })),
                  },
                }
              : {}),
          },
          include: { images: true },
        });
        return mapPrismaProduct(updated);
      } catch {
        return null;
      }
    }
    const idx = this.db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.db.products[idx] = {
      ...this.db.products[idx],
      ...patch,
      ...(patch.category ? { category: patch.category.trim().toLowerCase() } : {}),
    };
    this.persist();
    return this.db.products[idx];
  }

  async deleteProduct(id: string): Promise<boolean> {
    if (isPostgresConnected()) {
      try {
        await prisma.product.delete({ where: { id } });
        return true;
      } catch {
        return false;
      }
    }
    const before = this.db.products.length;
    this.db.products = this.db.products.filter((p) => p.id !== id);
    if (this.db.products.length === before) return false;
    this.db.reviews = this.db.reviews.filter((r) => r.productId !== id);
    this.db.wishlists = this.db.wishlists.map((w) => ({
      ...w,
      products: w.products.filter((pid) => pid !== id),
    }));
    this.db.carts = this.db.carts.map((c) => ({
      ...c,
      products: c.products.filter((item) => item.productId !== id),
    }));
    this.persist();
    return true;
  }

  // ---- Cart ----
  async getOrCreateCart(userId: string): Promise<CartRecord> {
    if (isPostgresConnected()) {
      const existing = await prisma.cart.findUnique({
        where: { userId },
        include: { items: true },
      });
      if (existing) {
        return {
          id: existing.id,
          userId: existing.userId,
          products: existing.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor,
          })),
          updatedAt: existing.updatedAt.toISOString(),
        };
      }
      const created = await prisma.cart.create({ data: { userId } });
      return {
        id: created.id,
        userId: created.userId,
        products: [],
        updatedAt: created.updatedAt.toISOString(),
      };
    }
    let cart = this.db.carts.find((c) => c.userId === userId);
    if (!cart) {
      cart = {
        id: generateId('cart'),
        userId,
        products: [],
        updatedAt: new Date().toISOString(),
      };
      this.db.carts.push(cart);
      this.persist();
    }
    return cart;
  }

  async saveCart(cart: CartRecord): Promise<CartRecord> {
    cart.updatedAt = new Date().toISOString();
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        const dbCart = await tx.cart.upsert({
          where: { userId: cart.userId },
          create: { userId: cart.userId },
          update: {},
        });
        await tx.cartItem.deleteMany({ where: { cartId: dbCart.id } });
        if (cart.products.length > 0) {
          await tx.cartItem.createMany({
            data: cart.products.map((item) => ({
              cartId: dbCart.id,
              productId: item.productId,
              quantity: item.quantity,
              selectedSize: item.selectedSize,
              selectedColor: item.selectedColor,
            })),
          });
        }
        cart.id = dbCart.id;
      });
      return cart;
    }
    const idx = this.db.carts.findIndex((c) => c.userId === cart.userId);
    if (idx === -1) {
      this.db.carts.push(cart);
    } else {
      this.db.carts[idx] = cart;
    }
    this.persist();
    return cart;
  }

  // ---- Wishlist ----
  async getOrCreateWishlist(userId: string): Promise<WishlistRecord> {
    if (isPostgresConnected()) {
      const rows = await prisma.wishlist.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return {
        id: `wl_${userId}`,
        userId,
        products: rows.map((r) => r.productId),
        updatedAt: rows[0]?.createdAt.toISOString() || new Date().toISOString(),
      };
    }
    let wl = this.db.wishlists.find((w) => w.userId === userId);
    if (!wl) {
      wl = {
        id: generateId('wl'),
        userId,
        products: [],
        updatedAt: new Date().toISOString(),
      };
      this.db.wishlists.push(wl);
      this.persist();
    }
    return wl;
  }

  async saveWishlist(wl: WishlistRecord): Promise<WishlistRecord> {
    wl.updatedAt = new Date().toISOString();
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        await tx.wishlist.deleteMany({ where: { userId: wl.userId } });
        if (wl.products.length > 0) {
          await tx.wishlist.createMany({
            data: [...new Set(wl.products)].map((productId) => ({
              userId: wl.userId,
              productId,
            })),
            skipDuplicates: true,
          });
        }
      });
      return wl;
    }
    const idx = this.db.wishlists.findIndex((w) => w.userId === wl.userId);
    if (idx === -1) {
      this.db.wishlists.push(wl);
    } else {
      this.db.wishlists[idx] = wl;
    }
    this.persist();
    return wl;
  }

  // ---- Addresses ----
  async listAddressesByUser(userId: string): Promise<AddressRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.address.findMany({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapPrismaAddress);
    }
    return this.db.addresses
      .filter((a) => a.userId === userId)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }

  async createAddress(
    input: Omit<AddressRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<AddressRecord> {
    if (isPostgresConnected()) {
      if (input.isDefault) {
        await prisma.address.updateMany({
          where: { userId: input.userId },
          data: { isDefault: false },
        });
      }
      const created = await prisma.address.create({ data: input });
      return mapPrismaAddress(created);
    }
    if (input.isDefault) {
      this.db.addresses.forEach((a) => {
        if (a.userId === input.userId) a.isDefault = false;
      });
    }
    const now = new Date().toISOString();
    const record: AddressRecord = {
      ...input,
      id: generateId('addr'),
      createdAt: now,
      updatedAt: now,
    };
    this.db.addresses.unshift(record);
    this.persist();
    return record;
  }

  async updateAddress(
    userId: string,
    id: string,
    patch: Partial<Omit<AddressRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<AddressRecord | null> {
    if (isPostgresConnected()) {
      const existing = await prisma.address.findFirst({ where: { id, userId } });
      if (!existing) return null;
      if (patch.isDefault) {
        await prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      const updated = await prisma.address.update({ where: { id }, data: patch });
      return mapPrismaAddress(updated);
    }
    const idx = this.db.addresses.findIndex((a) => a.id === id && a.userId === userId);
    if (idx === -1) return null;
    if (patch.isDefault) {
      this.db.addresses.forEach((a) => {
        if (a.userId === userId) a.isDefault = false;
      });
    }
    this.db.addresses[idx] = {
      ...this.db.addresses[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.db.addresses[idx];
  }

  async deleteAddress(userId: string, id: string): Promise<boolean> {
    if (isPostgresConnected()) {
      const res = await prisma.address.deleteMany({ where: { id, userId } });
      return res.count > 0;
    }
    const before = this.db.addresses.length;
    this.db.addresses = this.db.addresses.filter((a) => !(a.id === id && a.userId === userId));
    if (this.db.addresses.length === before) return false;
    this.persist();
    return true;
  }

  // ---- Orders ----
  async listOrders(): Promise<OrderRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(mapPrismaOrder);
    }
    return [...this.db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async listOrdersByUser(userId: string): Promise<OrderRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.order.findMany({
        where: { userId },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(mapPrismaOrder);
    }
    return this.db.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findOrderById(id: string): Promise<OrderRecord | undefined> {
    if (isPostgresConnected()) {
      const row = await prisma.order.findUnique({ where: { id }, include: { items: true } });
      return row ? mapPrismaOrder(row) : undefined;
    }
    return this.db.orders.find((o) => o.id === id);
  }

  async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<OrderRecord | undefined> {
    if (isPostgresConnected()) {
      const row = await prisma.order.findFirst({
        where: { razorpayOrderId },
        include: { items: true },
      });
      return row ? mapPrismaOrder(row) : undefined;
    }
    return this.db.orders.find((o) => o.razorpayOrderId === razorpayOrderId);
  }

  async createOrder(
    input: Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>
  ): Promise<OrderRecord> {
    const seq = 1001 + (isPostgresConnected() ? await prisma.order.count() : this.db.orders.length);
    const orderNumber = `FH-${seq}-${Math.floor(10 + Math.random() * 89)}`;
    if (isPostgresConnected()) {
      const created = await prisma.order.create({
        data: {
          orderNumber,
          userId: input.userId,
          shippingAddress: input.shippingAddress as object,
          subtotal: input.subtotal,
          discountAmount: input.discountAmount || 0,
          couponCode: input.couponCode || null,
          shippingFee: input.shippingFee,
          totalAmount: input.totalAmount,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          orderStatus: input.orderStatus as PrismaOrderStatus,
          razorpayOrderId: input.razorpayOrderId || null,
          razorpayPayId: input.razorpayPaymentId || null,
          stockDeducted: input.stockDeducted,
          items: {
            create: input.products.map((item: OrderItem) => ({
              productId: item.productId,
              name: item.name,
              brand: item.brand,
              image: item.image,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              selectedSize: item.selectedSize,
              selectedColor: item.selectedColor,
            })),
          },
        },
        include: { items: true },
      });
      return mapPrismaOrder(created);
    }
    const now = new Date().toISOString();
    const record: OrderRecord = {
      ...input,
      id: generateId('ord'),
      orderNumber,
      discountAmount: input.discountAmount || 0,
      createdAt: now,
      updatedAt: now,
    };
    this.db.orders.unshift(record);
    this.persist();
    return record;
  }

  async updateOrder(
    id: string,
    patch: Partial<Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt'>>
  ): Promise<OrderRecord | null> {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.order.update({
          where: { id },
          data: {
            ...(patch.paymentStatus !== undefined ? { paymentStatus: patch.paymentStatus } : {}),
            ...(patch.orderStatus !== undefined
              ? { orderStatus: patch.orderStatus as PrismaOrderStatus }
              : {}),
            ...(patch.razorpayOrderId !== undefined
              ? { razorpayOrderId: patch.razorpayOrderId }
              : {}),
            ...(patch.razorpayPaymentId !== undefined
              ? { razorpayPayId: patch.razorpayPaymentId }
              : {}),
            ...(patch.stockDeducted !== undefined ? { stockDeducted: patch.stockDeducted } : {}),
          },
          include: { items: true },
        });
        return mapPrismaOrder(updated);
      } catch {
        return null;
      }
    }
    const idx = this.db.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    this.db.orders[idx] = {
      ...this.db.orders[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.db.orders[idx];
  }

  async deductStockForOrder(order: OrderRecord): Promise<{ ok: boolean; missingItem?: string }> {
    if (order.stockDeducted) return { ok: true };

    if (isPostgresConnected()) {
      return prisma.$transaction(async (tx) => {
        for (const item of order.products) {
          const prod = await tx.product.findUnique({ where: { id: item.productId } });
          if (!prod || prod.stock < item.quantity) {
            return { ok: false, missingItem: item.name };
          }
        }
        for (const item of order.products) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: { stockDeducted: true },
        });
        order.stockDeducted = true;
        return { ok: true };
      });
    }

    for (const item of order.products) {
      const prod = this.db.products.find((p) => p.id === item.productId);
      if (!prod || prod.stock < item.quantity) {
        return { ok: false, missingItem: item.name };
      }
    }
    for (const item of order.products) {
      const prod = this.db.products.find((p) => p.id === item.productId)!;
      prod.stock -= item.quantity;
    }
    order.stockDeducted = true;
    order.updatedAt = new Date().toISOString();
    this.persist();
    return { ok: true };
  }

  async restoreStockForOrder(order: OrderRecord): Promise<void> {
    if (!order.stockDeducted) return;
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        for (const item of order.products) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: { stockDeducted: false },
        });
      });
      order.stockDeducted = false;
      return;
    }
    for (const item of order.products) {
      const prod = this.db.products.find((p) => p.id === item.productId);
      if (prod) {
        prod.stock += item.quantity;
      }
    }
    order.stockDeducted = false;
    order.updatedAt = new Date().toISOString();
    this.persist();
  }

  async hasUserPurchasedProduct(userId: string, productId: string): Promise<string | null> {
    if (isPostgresConnected()) {
      const order = await prisma.order.findFirst({
        where: {
          userId,
          orderStatus: { not: 'cancelled' },
          items: { some: { productId } },
        },
        select: { id: true },
      });
      return order?.id || null;
    }
    const order = this.db.orders.find(
      (o) =>
        o.userId === userId &&
        o.orderStatus !== 'cancelled' &&
        o.products.some((p) => p.productId === productId)
    );
    return order?.id || null;
  }

  // ---- Payments ----
  async recordPayment(
    input: Omit<PaymentRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PaymentRecord> {
    if (isPostgresConnected()) {
      const created = await prisma.payment.create({
        data: {
          orderId: input.orderId,
          provider: input.provider,
          method: input.method,
          amount: input.amount,
          currency: input.currency,
          status: input.status,
          razorpayOrderId: input.razorpayOrderId || null,
          razorpayPaymentId: input.razorpayPaymentId || null,
          razorpaySignature: input.razorpaySignature || null,
          webhookEventId: input.webhookEventId || null,
          failureReason: input.failureReason || null,
        },
      });
      return {
        ...input,
        id: created.id,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    }
    const now = new Date().toISOString();
    const record: PaymentRecord = {
      ...input,
      id: generateId('payrec'),
      createdAt: now,
      updatedAt: now,
    };
    this.db.payments.push(record);
    this.persist();
    return record;
  }

  async hasProcessedPaymentEvent(eventId: string): Promise<boolean> {
    if (isPostgresConnected()) {
      const row = await prisma.payment.findUnique({ where: { webhookEventId: eventId } });
      return Boolean(row);
    }
    return this.db.paymentEvents.some((e) => e.eventId === eventId);
  }

  async markPaymentEventProcessed(event: PaymentEventRecord): Promise<void> {
    if (isPostgresConnected()) {
      const order = await prisma.order.findUnique({ where: { id: event.orderId } });
      if (order) {
        await prisma.payment.upsert({
          where: { webhookEventId: event.eventId },
          update: { status: event.status === 'payment.captured' ? 'paid' : 'failed' },
          create: {
            orderId: order.id,
            provider: 'razorpay',
            method: order.paymentMethod,
            amount: order.totalAmount,
            currency: 'INR',
            status: event.status === 'payment.captured' ? 'paid' : 'failed',
            webhookEventId: event.eventId,
          },
        });
      }
      return;
    }
    if (!this.db.paymentEvents.some((e) => e.eventId === event.eventId)) {
      this.db.paymentEvents.push(event);
      this.persist();
    }
  }

  // ---- Reviews ----
  async listReviewsByProduct(productId: string): Promise<ReviewRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.review.findMany({
        where: { productId },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(mapPrismaReview);
    }
    return this.db.reviews
      .filter((r) => r.productId === productId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async hasUserReviewedProduct(userId: string, productId: string): Promise<boolean> {
    if (isPostgresConnected()) {
      const existing = await prisma.review.findUnique({
        where: { userId_productId: { userId, productId } },
      });
      return Boolean(existing);
    }
    return this.db.reviews.some((r) => r.userId === userId && r.productId === productId);
  }

  async addReview(input: Omit<ReviewRecord, 'id' | 'createdAt'>): Promise<ReviewRecord> {
    if (isPostgresConnected()) {
      const created = await prisma.review.create({
        data: {
          userId: input.userId,
          userName: input.userName,
          productId: input.productId,
          orderId: input.orderId || null,
          rating: input.rating,
          comment: input.comment,
          verifiedPurchase: Boolean(input.verifiedPurchase),
        },
      });
      const all = await prisma.review.findMany({
        where: { productId: input.productId },
        select: { rating: true },
      });
      const avg = all.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, all.length);
      const product = await prisma.product.findUnique({ where: { id: input.productId } });
      await prisma.product.update({
        where: { id: input.productId },
        data: {
          rating: Math.round(avg * 10) / 10,
          reviewCount: Math.max((product?.reviewCount || 0) + 1, all.length),
        },
      });
      return mapPrismaReview(created);
    }
    const record: ReviewRecord = {
      ...input,
      id: generateId('rev'),
      createdAt: new Date().toISOString(),
    };
    this.db.reviews.unshift(record);
    const product = this.db.products.find((p) => p.id === input.productId);
    if (product) {
      const prodReviews = this.db.reviews.filter((r) => r.productId === input.productId);
      const avg = prodReviews.reduce((sum, r) => sum + r.rating, 0) / prodReviews.length;
      product.rating = Math.round(avg * 10) / 10;
      product.reviewCount = Math.max(product.reviewCount + 1, prodReviews.length);
    }
    this.persist();
    return record;
  }

  // ---- Coupons & Usage ----
  async listCoupons(): Promise<CouponRecord[]> {
    if (isPostgresConnected()) {
      const rows = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
      return rows.map(mapPrismaCoupon);
    }
    return this.db.coupons;
  }

  async findCouponByCode(code: string): Promise<CouponRecord | undefined> {
    const normalized = code.trim().toUpperCase();
    if (isPostgresConnected()) {
      const row = await prisma.coupon.findUnique({ where: { code: normalized } });
      return row ? mapPrismaCoupon(row) : undefined;
    }
    return this.db.coupons.find((c) => c.code.toUpperCase() === normalized);
  }

  async countCouponUsageByUser(couponId: string, userId: string): Promise<number> {
    if (isPostgresConnected()) {
      return prisma.couponUsage.count({ where: { couponId, userId } });
    }
    return this.db.couponUsages.filter((u) => u.couponId === couponId && u.userId === userId).length;
  }

  async createCoupon(
    input: Omit<CouponRecord, 'id' | 'usedCount' | 'createdAt'>
  ): Promise<CouponRecord> {
    const code = input.code.trim().toUpperCase();
    if (isPostgresConnected()) {
      const created = await prisma.coupon.create({
        data: {
          code,
          description: input.description || '',
          discountType: input.discountType,
          discountValue: input.discountValue,
          minOrderAmount: input.minOrderAmount || 0,
          maxDiscount: input.maxDiscount ?? null,
          usageLimit: input.usageLimit ?? null,
          perUserLimit: input.perUserLimit || 1,
          active: input.active,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        },
      });
      return mapPrismaCoupon(created);
    }
    const record: CouponRecord = {
      ...input,
      id: generateId('cpn'),
      code,
      usedCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.db.coupons.unshift(record);
    this.persist();
    return record;
  }

  async updateCoupon(
    id: string,
    patch: Partial<Omit<CouponRecord, 'id' | 'createdAt'>>
  ): Promise<CouponRecord | null> {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.coupon.update({
          where: { id },
          data: {
            ...(patch.code !== undefined ? { code: patch.code.trim().toUpperCase() } : {}),
            ...(patch.description !== undefined ? { description: patch.description } : {}),
            ...(patch.discountType !== undefined ? { discountType: patch.discountType } : {}),
            ...(patch.discountValue !== undefined ? { discountValue: patch.discountValue } : {}),
            ...(patch.minOrderAmount !== undefined ? { minOrderAmount: patch.minOrderAmount } : {}),
            ...(patch.maxDiscount !== undefined ? { maxDiscount: patch.maxDiscount } : {}),
            ...(patch.usageLimit !== undefined ? { usageLimit: patch.usageLimit } : {}),
            ...(patch.perUserLimit !== undefined ? { perUserLimit: patch.perUserLimit } : {}),
            ...(patch.active !== undefined ? { active: patch.active } : {}),
            ...(patch.expiresAt !== undefined
              ? { expiresAt: patch.expiresAt ? new Date(patch.expiresAt) : null }
              : {}),
          },
        });
        return mapPrismaCoupon(updated);
      } catch {
        return null;
      }
    }
    const idx = this.db.coupons.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    this.db.coupons[idx] = { ...this.db.coupons[idx], ...patch };
    this.persist();
    return this.db.coupons[idx];
  }

  async deleteCoupon(id: string): Promise<boolean> {
    if (isPostgresConnected()) {
      try {
        await prisma.coupon.delete({ where: { id } });
        return true;
      } catch {
        return false;
      }
    }
    const before = this.db.coupons.length;
    this.db.coupons = this.db.coupons.filter((c) => c.id !== id);
    if (this.db.coupons.length === before) return false;
    this.persist();
    return true;
  }

  async recordCouponUsage(input: Omit<CouponUsageRecord, 'id' | 'usedAt'>): Promise<void> {
    if (isPostgresConnected()) {
      await prisma.$transaction([
        prisma.couponUsage.create({ data: input }),
        prisma.coupon.update({
          where: { id: input.couponId },
          data: { usedCount: { increment: 1 } },
        }),
      ]);
      return;
    }
    this.db.couponUsages.push({
      ...input,
      id: generateId('cu'),
      usedAt: new Date().toISOString(),
    });
    const coupon = this.db.coupons.find((c) => c.id === input.couponId);
    if (coupon) coupon.usedCount += 1;
    this.persist();
  }

  // ---- Newsletter ----
  async subscribeNewsletter(
    email: string
  ): Promise<{ record: NewsletterRecord; alreadySubscribed: boolean }> {
    const normalized = email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const existing = await prisma.newsletterSubscriber.findUnique({
        where: { email: normalized },
      });
      if (existing) {
        return {
          record: {
            id: existing.id,
            email: existing.email,
            createdAt: existing.createdAt.toISOString(),
          },
          alreadySubscribed: true,
        };
      }
      const created = await prisma.newsletterSubscriber.create({ data: { email: normalized } });
      return {
        record: {
          id: created.id,
          email: created.email,
          createdAt: created.createdAt.toISOString(),
        },
        alreadySubscribed: false,
      };
    }
    const existing = this.db.newsletter.find((n) => n.email === normalized);
    if (existing) {
      return { record: existing, alreadySubscribed: true };
    }
    const record: NewsletterRecord = {
      id: generateId('nl'),
      email: normalized,
      createdAt: new Date().toISOString(),
    };
    this.db.newsletter.push(record);
    this.persist();
    return { record, alreadySubscribed: false };
  }
}

export const storeService = new StoreService();
