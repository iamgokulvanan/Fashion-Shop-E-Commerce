import type {
  AdminDashboardStats,
  CartSummary,
  Category,
  Order,
  OrderStatus,
  PaginationMeta,
  Product,
  ProductReview,
  ShippingAddress,
  User,
} from '../types';

const TOKEN_STORAGE_KEY = 'fashionhub_token';

function readStoredToken(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

let authToken: string | null = readStoredToken();

export function setAuthToken(token: string | null): void {
  authToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Storage unavailable (e.g. strict private browsing); fall back to in-memory token
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<Envelope<T>> {
  const headers = new Headers(options.headers || {});
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError('Unable to reach server. Please check your connection and try again.', 0);
  }

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? ((await res.json().catch(() => ({}))) as Partial<Envelope<T>>)
    : {};

  if (!res.ok || payload.success === false) {
    const fallbackMsg =
      res.status === 404
        ? 'API endpoint unavailable. Please verify backend deployment.'
        : 'Request failed. Please try again.';
    throw new ApiError(payload.message || fallbackMsg, res.status);
  }
  return payload as Envelope<T>;
}

export const api = {
  // Health
  health: () => request<{ status: string; database: string; payments: string; media: string }>('/health'),

  // Categories
  getCategories: () => request<Category[]>('/categories'),

  // Products
  getProducts: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Product[]>(`/products${suffix}`);
  },
  getProductById: (id: string) => request<Product>(`/products/${encodeURIComponent(id)}`),
  createProduct: (formData: FormData) =>
    request<Product>('/products', { method: 'POST', body: formData }),
  updateProduct: (id: string, body: FormData | Record<string, unknown>) =>
    request<Product>(`/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  deleteProduct: (id: string) =>
    request<null>(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addReview: (productId: string, rating: number, comment: string) =>
    request<ProductReview>(`/products/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    }),

  // Auth
  register: (payload: { name: string; email: string; password: string; phone?: string; address?: string }) =>
    request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getProfile: () => request<{ user: User }>('/auth/profile'),
  updateProfile: (payload: { name?: string; phone?: string; address?: string }) =>
    request<{ user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  forgotPassword: (email: string) =>
    request<{ resetToken?: string; expiresAt?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, newPassword: string) =>
    request<null>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  getAdminStatus: () =>
    request<{ setupRequired: boolean; configuredViaEnv: boolean; claimed: boolean }>('/auth/admin/status'),
  setupInitialAdmin: (payload: { name: string; email: string; password: string; phone?: string }) =>
    request<{ user: User; token: string }>('/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Cart
  getCart: () => request<CartSummary>('/cart'),
  addToCart: (productId: string, quantity: number, selectedSize: string, selectedColor: string) =>
    request<CartSummary>('/cart/add', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity, selectedSize, selectedColor }),
    }),
  updateCartItem: (productId: string, quantity: number, selectedSize: string, selectedColor: string) =>
    request<CartSummary>('/cart/update', {
      method: 'PUT',
      body: JSON.stringify({ productId, quantity, selectedSize, selectedColor }),
    }),
  removeCartItem: (productId: string, selectedSize: string, selectedColor: string) => {
    const qs = new URLSearchParams({ size: selectedSize, color: selectedColor }).toString();
    return request<CartSummary>(`/cart/remove/${encodeURIComponent(productId)}?${qs}`, {
      method: 'DELETE',
    });
  },
  clearCart: () => request<CartSummary>('/cart/clear', { method: 'DELETE' }),

  // Wishlist
  getWishlist: () => request<{ productIds: string[]; products: Product[] }>('/wishlist'),
  addToWishlist: (productId: string) =>
    request<{ productIds: string[]; products: Product[] }>('/wishlist/add', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    }),
  removeFromWishlist: (productId: string) =>
    request<{ productIds: string[]; products: Product[] }>(
      `/wishlist/remove/${encodeURIComponent(productId)}`,
      { method: 'DELETE' }
    ),

  // Orders
  createOrder: (shippingAddress: ShippingAddress, paymentMethod: 'razorpay' | 'cod') =>
    request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify({ shippingAddress, paymentMethod }),
    }),
  getMyOrders: () => request<Order[]>('/orders/my-orders'),
  cancelOrder: (orderId: string) =>
    request<Order>(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'PUT' }),

  // Payments (Razorpay)
  createRazorpayOrder: (orderId: string) =>
    request<{
      orderId: string;
      orderNumber: string;
      razorpayOrderId: string;
      amount: number;
      currency: string;
      keyId: string | null;
      mode: 'live' | 'sandbox';
      sandboxPaymentId?: string;
      sandboxSignature?: string;
    }>('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    }),
  verifyRazorpayPayment: (payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    request<Order>('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  markPaymentFailed: (orderId: string) =>
    request<Order>('/payments/failed', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    }),

  // Admin
  getAdminDashboard: () => request<AdminDashboardStats>('/admin/dashboard'),
  getAdminUsers: () => request<User[]>('/admin/users'),
  getAdminOrders: () => request<Order[]>('/admin/orders'),
  getAdminProducts: () => request<Product[]>('/admin/products'),
  updateAdminOrderStatus: (orderId: string, status: OrderStatus) =>
    request<Order>(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  deleteAdminUser: (userId: string) =>
    request<null>(`/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }),

  // Newsletter
  subscribeNewsletter: (email: string) =>
    request<{ email: string; alreadySubscribed: boolean }>('/newsletter/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
};
