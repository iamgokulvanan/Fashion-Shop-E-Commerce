import fs from 'fs';
import os from 'os';
import path from 'path';
import { isMongoConnected } from '../config/db';
import {
  CartModel,
  CategoryModel,
  NewsletterModel,
  OrderModel,
  PaymentEventModel,
  ProductModel,
  ReviewModel,
  UserModel,
  WishlistModel,
} from '../models/mongooseSchemas';
import type {
  CartRecord,
  CategoryRecord,
  NewsletterRecord,
  OrderRecord,
  PaymentEventRecord,
  ProductRecord,
  PublicUser,
  ReviewRecord,
  StoreDatabase,
  UserRecord,
  WishlistRecord,
} from '../models/types';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_REVIEWS } from '../utils/seedData';
import { generateId } from '../utils/security';

// Serverless deployments (Vercel) have a read-only filesystem except /tmp
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'fashionhub-data')
  : path.resolve(process.cwd(), 'backend/data');
const DB_FILE = path.join(DATA_DIR, 'fashionhub-db.json');

function createDefaultDb(): StoreDatabase {
  return {
    users: [],
    categories: [...SEED_CATEGORIES],
    products: [...SEED_PRODUCTS],
    carts: [],
    wishlists: [],
    orders: [],
    reviews: [...SEED_REVIEWS],
    newsletter: [],
    paymentEvents: [],
  };
}

function stripMongoId<T>(doc: Record<string, unknown> | null | undefined): T | undefined {
  if (!doc) return undefined;
  const copy = { ...doc };
  delete copy._id;
  delete copy.__v;
  return copy as T;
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
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [...SEED_REVIEWS],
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
      createdAt: user.createdAt,
    };
  }

  // ---- Users ----
  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return stripMongoId<UserRecord>(doc as Record<string, unknown> | null);
    }
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  async findUserById(id: string): Promise<UserRecord | undefined> {
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ id }).lean();
      return stripMongoId<UserRecord>(doc as Record<string, unknown> | null);
    }
    return this.db.users.find((u) => u.id === id);
  }

  async hasAdminUser(): Promise<boolean> {
    if (isMongoConnected()) {
      const exists = await UserModel.exists({ role: 'admin' });
      return Boolean(exists);
    }
    return this.db.users.some((u) => u.role === 'admin');
  }

  async listUsers(): Promise<PublicUser[]> {
    if (isMongoConnected()) {
      const docs = await UserModel.find({}).sort({ createdAt: -1 }).lean();
      return docs
        .map((d) => stripMongoId<UserRecord>(d as Record<string, unknown>))
        .filter((u): u is UserRecord => Boolean(u))
        .map((u) => this.toPublicUser(u));
    }
    return this.db.users.map((u) => this.toPublicUser(u));
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    const record: UserRecord = {
      ...input,
      id: generateId('usr'),
      email: input.email.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    if (isMongoConnected()) {
      await UserModel.create(record);
      return record;
    }
    this.db.users.push(record);
    this.persist();
    return record;
  }

  async updateUser(
    id: string,
    patch: Partial<Omit<UserRecord, 'id' | 'createdAt'>>
  ): Promise<UserRecord | null> {
    if (isMongoConnected()) {
      const updated = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return stripMongoId<UserRecord>(updated as Record<string, unknown> | null) || null;
    }
    const idx = this.db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.db.users[idx] = { ...this.db.users[idx], ...patch };
    this.persist();
    return this.db.users[idx];
  }

  async deleteUser(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      const res = await UserModel.deleteOne({ id });
      if (!res.deletedCount) return false;
      await Promise.all([
        CartModel.deleteOne({ userId: id }),
        WishlistModel.deleteOne({ userId: id }),
      ]);
      return true;
    }
    const before = this.db.users.length;
    this.db.users = this.db.users.filter((u) => u.id !== id);
    if (this.db.users.length === before) return false;
    this.db.carts = this.db.carts.filter((c) => c.userId !== id);
    this.db.wishlists = this.db.wishlists.filter((w) => w.userId !== id);
    this.persist();
    return true;
  }

  async findUserByResetTokenHash(tokenHash: string): Promise<UserRecord | undefined> {
    const now = Date.now();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ resetTokenHash: tokenHash }).lean();
      const user = stripMongoId<UserRecord>(doc as Record<string, unknown> | null);
      if (user && user.resetTokenExpiresAt && new Date(user.resetTokenExpiresAt).getTime() > now) {
        return user;
      }
      return undefined;
    }
    return this.db.users.find(
      (u) =>
        u.resetTokenHash === tokenHash &&
        u.resetTokenExpiresAt &&
        new Date(u.resetTokenExpiresAt).getTime() > now
    );
  }

  // ---- Categories ----
  async listCategories(): Promise<CategoryRecord[]> {
    if (isMongoConnected()) {
      const docs = await CategoryModel.find({}).lean();
      if (docs.length > 0) {
        return docs
          .map((d) => stripMongoId<CategoryRecord>(d as Record<string, unknown>))
          .filter((c): c is CategoryRecord => Boolean(c));
      }
      return [...SEED_CATEGORIES];
    }
    return this.db.categories;
  }

  // ---- Products ----
  async listProducts(): Promise<ProductRecord[]> {
    if (isMongoConnected()) {
      const docs = await ProductModel.find({}).sort({ createdAt: -1 }).lean();
      return docs
        .map((d) => stripMongoId<ProductRecord>(d as Record<string, unknown>))
        .filter((p): p is ProductRecord => Boolean(p));
    }
    return this.db.products;
  }

  async getProductMap(): Promise<Map<string, ProductRecord>> {
    const products = await this.listProducts();
    return new Map(products.map((p) => [p.id, p]));
  }

  async findProductById(id: string): Promise<ProductRecord | undefined> {
    if (isMongoConnected()) {
      const doc = await ProductModel.findOne({ id }).lean();
      return stripMongoId<ProductRecord>(doc as Record<string, unknown> | null);
    }
    return this.db.products.find((p) => p.id === id);
  }

  async createProduct(
    input: Omit<ProductRecord, 'id' | 'createdAt' | 'rating' | 'reviewCount'>
  ): Promise<ProductRecord> {
    const record: ProductRecord = {
      ...input,
      id: generateId('prod'),
      category: input.category.trim().toLowerCase(),
      rating: 0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
    };
    if (isMongoConnected()) {
      await ProductModel.create(record);
      return record;
    }
    this.db.products.unshift(record);
    this.persist();
    return record;
  }

  async updateProduct(
    id: string,
    patch: Partial<Omit<ProductRecord, 'id' | 'createdAt'>>
  ): Promise<ProductRecord | null> {
    const nextPatch = {
      ...patch,
      ...(patch.category ? { category: patch.category.trim().toLowerCase() } : {}),
    };
    if (isMongoConnected()) {
      const updated = await ProductModel.findOneAndUpdate(
        { id },
        { $set: nextPatch },
        { new: true }
      ).lean();
      return stripMongoId<ProductRecord>(updated as Record<string, unknown> | null) || null;
    }
    const idx = this.db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.db.products[idx] = { ...this.db.products[idx], ...nextPatch };
    this.persist();
    return this.db.products[idx];
  }

  async deleteProduct(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      const res = await ProductModel.deleteOne({ id });
      if (!res.deletedCount) return false;
      await Promise.all([
        ReviewModel.deleteMany({ productId: id }),
        WishlistModel.updateMany({}, { $pull: { products: id } }),
        CartModel.updateMany({}, { $pull: { products: { productId: id } } }),
      ]);
      return true;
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
    if (isMongoConnected()) {
      const existing = await CartModel.findOne({ userId }).lean();
      if (existing) {
        return stripMongoId<CartRecord>(existing as Record<string, unknown>)!;
      }
      const fresh: CartRecord = {
        id: generateId('cart'),
        userId,
        products: [],
        updatedAt: new Date().toISOString(),
      };
      await CartModel.create(fresh);
      return fresh;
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
    if (isMongoConnected()) {
      await CartModel.findOneAndUpdate(
        { userId: cart.userId },
        { $set: { id: cart.id, products: cart.products, updatedAt: cart.updatedAt } },
        { upsert: true, new: true }
      );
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
    if (isMongoConnected()) {
      const existing = await WishlistModel.findOne({ userId }).lean();
      if (existing) {
        return stripMongoId<WishlistRecord>(existing as Record<string, unknown>)!;
      }
      const fresh: WishlistRecord = {
        id: generateId('wl'),
        userId,
        products: [],
        updatedAt: new Date().toISOString(),
      };
      await WishlistModel.create(fresh);
      return fresh;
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
    if (isMongoConnected()) {
      await WishlistModel.findOneAndUpdate(
        { userId: wl.userId },
        { $set: { id: wl.id, products: wl.products, updatedAt: wl.updatedAt } },
        { upsert: true, new: true }
      );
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

  // ---- Orders ----
  async listOrders(): Promise<OrderRecord[]> {
    if (isMongoConnected()) {
      const docs = await OrderModel.find({}).sort({ createdAt: -1 }).lean();
      return docs
        .map((d) => stripMongoId<OrderRecord>(d as Record<string, unknown>))
        .filter((o): o is OrderRecord => Boolean(o));
    }
    return [...this.db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async listOrdersByUser(userId: string): Promise<OrderRecord[]> {
    if (isMongoConnected()) {
      const docs = await OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs
        .map((d) => stripMongoId<OrderRecord>(d as Record<string, unknown>))
        .filter((o): o is OrderRecord => Boolean(o));
    }
    return this.db.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findOrderById(id: string): Promise<OrderRecord | undefined> {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ id }).lean();
      return stripMongoId<OrderRecord>(doc as Record<string, unknown> | null);
    }
    return this.db.orders.find((o) => o.id === id);
  }

  async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<OrderRecord | undefined> {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ razorpayOrderId }).lean();
      return stripMongoId<OrderRecord>(doc as Record<string, unknown> | null);
    }
    return this.db.orders.find((o) => o.razorpayOrderId === razorpayOrderId);
  }

  async createOrder(
    input: Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>
  ): Promise<OrderRecord> {
    const now = new Date().toISOString();
    const count = isMongoConnected() ? await OrderModel.countDocuments() : this.db.orders.length;
    const seq = 1001 + count;
    const record: OrderRecord = {
      ...input,
      id: generateId('ord'),
      orderNumber: `FH-${seq}-${Math.floor(10 + Math.random() * 89)}`,
      createdAt: now,
      updatedAt: now,
    };
    if (isMongoConnected()) {
      await OrderModel.create(record);
      return record;
    }
    this.db.orders.unshift(record);
    this.persist();
    return record;
  }

  async updateOrder(
    id: string,
    patch: Partial<Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt'>>
  ): Promise<OrderRecord | null> {
    const nextPatch = { ...patch, updatedAt: new Date().toISOString() };
    if (isMongoConnected()) {
      const updated = await OrderModel.findOneAndUpdate(
        { id },
        { $set: nextPatch },
        { new: true }
      ).lean();
      return stripMongoId<OrderRecord>(updated as Record<string, unknown> | null) || null;
    }
    const idx = this.db.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    this.db.orders[idx] = { ...this.db.orders[idx], ...nextPatch };
    this.persist();
    return this.db.orders[idx];
  }

  async deductStockForOrder(order: OrderRecord): Promise<{ ok: boolean; missingItem?: string }> {
    if (order.stockDeducted) return { ok: true };

    if (isMongoConnected()) {
      for (const item of order.products) {
        const prod = await this.findProductById(item.productId);
        if (!prod || prod.stock < item.quantity) {
          return { ok: false, missingItem: item.name };
        }
      }
      for (const item of order.products) {
        await ProductModel.updateOne(
          { id: item.productId, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } }
        );
      }
      order.stockDeducted = true;
      order.updatedAt = new Date().toISOString();
      await OrderModel.updateOne(
        { id: order.id },
        { $set: { stockDeducted: true, updatedAt: order.updatedAt } }
      );
      return { ok: true };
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
    if (isMongoConnected()) {
      for (const item of order.products) {
        await ProductModel.updateOne(
          { id: item.productId },
          { $inc: { stock: item.quantity } }
        );
      }
      order.stockDeducted = false;
      order.updatedAt = new Date().toISOString();
      await OrderModel.updateOne(
        { id: order.id },
        { $set: { stockDeducted: false, updatedAt: order.updatedAt } }
      );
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

  // ---- Reviews ----
  async listReviewsByProduct(productId: string): Promise<ReviewRecord[]> {
    if (isMongoConnected()) {
      const docs = await ReviewModel.find({ productId }).sort({ createdAt: -1 }).lean();
      return docs
        .map((d) => stripMongoId<ReviewRecord>(d as Record<string, unknown>))
        .filter((r): r is ReviewRecord => Boolean(r));
    }
    return this.db.reviews
      .filter((r) => r.productId === productId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async addReview(input: Omit<ReviewRecord, 'id' | 'createdAt'>): Promise<ReviewRecord> {
    const record: ReviewRecord = {
      ...input,
      id: generateId('rev'),
      createdAt: new Date().toISOString(),
    };
    if (isMongoConnected()) {
      await ReviewModel.create(record);
      const product = await this.findProductById(input.productId);
      if (product) {
        const prodReviews = await this.listReviewsByProduct(input.productId);
        const avg = prodReviews.reduce((sum, r) => sum + r.rating, 0) / prodReviews.length;
        await ProductModel.updateOne(
          { id: input.productId },
          {
            $set: {
              rating: Math.round(avg * 10) / 10,
              reviewCount: Math.max(product.reviewCount + 1, prodReviews.length),
            },
          }
        );
      }
      return record;
    }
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

  // ---- Newsletter ----
  async subscribeNewsletter(
    email: string
  ): Promise<{ record: NewsletterRecord; alreadySubscribed: boolean }> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const existing = await NewsletterModel.findOne({ email: normalized }).lean();
      if (existing) {
        return {
          record: stripMongoId<NewsletterRecord>(existing as Record<string, unknown>)!,
          alreadySubscribed: true,
        };
      }
      const record: NewsletterRecord = {
        id: generateId('nl'),
        email: normalized,
        createdAt: new Date().toISOString(),
      };
      await NewsletterModel.create(record);
      return { record, alreadySubscribed: false };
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

  // ---- Payment webhook idempotency ----
  async hasProcessedPaymentEvent(eventId: string): Promise<boolean> {
    if (isMongoConnected()) {
      const exists = await PaymentEventModel.exists({ eventId });
      return Boolean(exists);
    }
    return this.db.paymentEvents.some((e) => e.eventId === eventId);
  }

  async markPaymentEventProcessed(event: PaymentEventRecord): Promise<void> {
    if (isMongoConnected()) {
      await PaymentEventModel.updateOne(
        { eventId: event.eventId },
        { $setOnInsert: event },
        { upsert: true }
      );
      return;
    }
    if (!this.db.paymentEvents.some((e) => e.eventId === event.eventId)) {
      this.db.paymentEvents.push(event);
      this.persist();
    }
  }
}

export const storeService = new StoreService();
