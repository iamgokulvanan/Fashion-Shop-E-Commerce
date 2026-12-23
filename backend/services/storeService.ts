import fs from 'fs';
import path from 'path';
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

const DATA_DIR = path.resolve(process.cwd(), 'backend/data');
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

class StoreService {
  private db: StoreDatabase;
  private writeChain: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.load();
  }

  private load(): StoreDatabase {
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
      console.error('Failed to persist store snapshot:', (err as Error).message);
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
        console.error('Store write error:', (err as Error).message);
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
  findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  findUserById(id: string): UserRecord | undefined {
    return this.db.users.find((u) => u.id === id);
  }

  hasAdminUser(): boolean {
    return this.db.users.some((u) => u.role === 'admin');
  }

  listUsers(): PublicUser[] {
    return this.db.users.map((u) => this.toPublicUser(u));
  }

  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord {
    const record: UserRecord = {
      ...input,
      id: generateId('usr'),
      email: input.email.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    this.db.users.push(record);
    this.persist();
    return record;
  }

  updateUser(id: string, patch: Partial<Omit<UserRecord, 'id' | 'createdAt'>>): UserRecord | null {
    const idx = this.db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.db.users[idx] = { ...this.db.users[idx], ...patch };
    this.persist();
    return this.db.users[idx];
  }

  deleteUser(id: string): boolean {
    const before = this.db.users.length;
    this.db.users = this.db.users.filter((u) => u.id !== id);
    if (this.db.users.length === before) return false;
    this.db.carts = this.db.carts.filter((c) => c.userId !== id);
    this.db.wishlists = this.db.wishlists.filter((w) => w.userId !== id);
    this.persist();
    return true;
  }

  findUserByResetTokenHash(tokenHash: string): UserRecord | undefined {
    const now = Date.now();
    return this.db.users.find(
      (u) =>
        u.resetTokenHash === tokenHash &&
        u.resetTokenExpiresAt &&
        new Date(u.resetTokenExpiresAt).getTime() > now
    );
  }

  // ---- Categories ----
  listCategories(): CategoryRecord[] {
    return this.db.categories;
  }

  // ---- Products ----
  listProducts(): ProductRecord[] {
    return this.db.products;
  }

  getProductMap(): Map<string, ProductRecord> {
    return new Map(this.db.products.map((p) => [p.id, p]));
  }

  findProductById(id: string): ProductRecord | undefined {
    return this.db.products.find((p) => p.id === id);
  }

  createProduct(input: Omit<ProductRecord, 'id' | 'createdAt' | 'rating' | 'reviewCount'>): ProductRecord {
    const record: ProductRecord = {
      ...input,
      id: generateId('prod'),
      category: input.category.trim().toLowerCase(),
      rating: 0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.db.products.unshift(record);
    this.persist();
    return record;
  }

  updateProduct(id: string, patch: Partial<Omit<ProductRecord, 'id' | 'createdAt'>>): ProductRecord | null {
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

  deleteProduct(id: string): boolean {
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
  getOrCreateCart(userId: string): CartRecord {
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

  saveCart(cart: CartRecord): CartRecord {
    cart.updatedAt = new Date().toISOString();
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
  getOrCreateWishlist(userId: string): WishlistRecord {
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

  saveWishlist(wl: WishlistRecord): WishlistRecord {
    wl.updatedAt = new Date().toISOString();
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
  listOrders(): OrderRecord[] {
    return [...this.db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  listOrdersByUser(userId: string): OrderRecord[] {
    return this.db.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  findOrderById(id: string): OrderRecord | undefined {
    return this.db.orders.find((o) => o.id === id);
  }

  findOrderByRazorpayOrderId(razorpayOrderId: string): OrderRecord | undefined {
    return this.db.orders.find((o) => o.razorpayOrderId === razorpayOrderId);
  }

  createOrder(input: Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>): OrderRecord {
    const seq = 1001 + this.db.orders.length;
    const now = new Date().toISOString();
    const record: OrderRecord = {
      ...input,
      id: generateId('ord'),
      orderNumber: `FH-${seq}`,
      createdAt: now,
      updatedAt: now,
    };
    this.db.orders.unshift(record);
    this.persist();
    return record;
  }

  updateOrder(id: string, patch: Partial<Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt'>>): OrderRecord | null {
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

  deductStockForOrder(order: OrderRecord): { ok: boolean; missingItem?: string } {
    if (order.stockDeducted) return { ok: true };

    // Validate all lines first so deduction is atomic
    for (const item of order.products) {
      const prod = this.findProductById(item.productId);
      if (!prod || prod.stock < item.quantity) {
        return { ok: false, missingItem: item.name };
      }
    }

    for (const item of order.products) {
      const prod = this.findProductById(item.productId)!;
      prod.stock -= item.quantity;
    }

    order.stockDeducted = true;
    order.updatedAt = new Date().toISOString();
    this.persist();
    return { ok: true };
  }

  restoreStockForOrder(order: OrderRecord): void {
    if (!order.stockDeducted) return;
    for (const item of order.products) {
      const prod = this.findProductById(item.productId);
      if (prod) {
        prod.stock += item.quantity;
      }
    }
    order.stockDeducted = false;
    order.updatedAt = new Date().toISOString();
    this.persist();
  }

  // ---- Reviews ----
  listReviewsByProduct(productId: string): ReviewRecord[] {
    return this.db.reviews
      .filter((r) => r.productId === productId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  addReview(input: Omit<ReviewRecord, 'id' | 'createdAt'>): ReviewRecord {
    const record: ReviewRecord = {
      ...input,
      id: generateId('rev'),
      createdAt: new Date().toISOString(),
    };
    this.db.reviews.unshift(record);
    const product = this.findProductById(input.productId);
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
  subscribeNewsletter(email: string): { record: NewsletterRecord; alreadySubscribed: boolean } {
    const normalized = email.trim().toLowerCase();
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
  hasProcessedPaymentEvent(eventId: string): boolean {
    return this.db.paymentEvents.some((e) => e.eventId === eventId);
  }

  markPaymentEventProcessed(event: PaymentEventRecord): void {
    if (!this.hasProcessedPaymentEvent(event.eventId)) {
      this.db.paymentEvents.push(event);
      this.persist();
    }
  }
}

export const storeService = new StoreService();
