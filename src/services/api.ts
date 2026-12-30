import type {
  AdminCustomer,
  AdminDashboardStats,
  CartSummary,
  Category,
  Coupon,
  Order,
  OrderStatus,
  PaginationMeta,
  Product,
  ProductReview,
  SavedAddress,
  ShippingAddress,
  User,
} from '../types';

const TOKEN_STORAGE_KEY = 'fashionhub_token';
const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const API_BASE = RAW_API_URL ? `${RAW_API_URL}/api` : '/api';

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
    // Storage unavailable; fall back to in-memory token / HTTP-only cookie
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
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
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
  health: () =>
    request<{
      status: string;
      database: string;
      persistentDb?: boolean;
      payments: string;
      media: string;
    }>('/health'),

  // Categories
  getCategories: () => request<Category[]>('/categories'),
  createCategory: (payload: { name: string; slug?: string; description?: string; image?: string }) =>
    request<Category>('/categories', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCategory: (id: string) =>
    request<null>(`/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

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
  logout: () => request<null>('/auth/logout', { method: 'POST' }),
  getProfile: () => request<{ user: User }>('/auth/me'),
  updateProfile: (payload: { name?: string; phone?: string; address?: string }) =>
    request<{ user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<null>('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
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

  // Addresses
  getAddresses: () => request<SavedAddress[]>('/addresses'),
  createAddress: (payload: ShippingAddress & { label?: string; isDefault?: boolean }) =>
    request<SavedAddress>('/addresses', { method: 'POST', body: JSON.stringify(payload) }),
  updateAddress: (id: string, payload: Partial<ShippingAddress & { label?: string; isDefault?: boolean }>) =>
    request<SavedAddress>(`/addresses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAddress: (id: string) =>
    request<null>(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Coupons
  getActiveCoupons: () => request<Coupon[]>('/coupons/active'),
  validateCoupon: (code: string) =>
    request<{
      code: string;
      description: string;
      discountAmount: number;
      subtotal: number;
      shippingFee: number;
      finalTotal: number;
    }>('/coupons/validate', { method: 'POST', body: JSON.stringify({ code }) }),
  adminListCoupons: () => request<Coupon[]>('/coupons'),
  adminCreateCoupon: (payload: {
    code: string;
    description?: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    minOrderAmount?: number;
    maxDiscount?: number | null;
    usageLimit?: number | null;
    perUserLimit?: number;
    expiresAt?: string | null;
  }) => request<Coupon>('/coupons', { method: 'POST', body: JSON.stringify(payload) }),
  adminToggleCoupon: (id: string, active: boolean) =>
    request<Coupon>(`/coupons/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ active }),
    }),
  adminDeleteCoupon: (id: string) =>
    request<null>(`/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' }),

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
  createOrder: (
    shippingAddress: ShippingAddress,
    paymentMethod: 'razorpay' | 'cod',
    couponCode?: string | null
  ) =>
    request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify({ shippingAddress, paymentMethod, couponCode: couponCode || undefined }),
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
  getAdminUsers: () => request<AdminCustomer[]>('/admin/customers'),
  getAdminCustomerOrders: (userId: string) =>
    request<{ customer: User; orders: Order[] }>(
      `/admin/customers/${encodeURIComponent(userId)}/orders`
    ),
  toggleAdminCustomerBlocked: (userId: string, isBlocked: boolean) =>
    request<User>(`/admin/customers/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked }),
    }),
  getAdminOrders: () => request<Order[]>('/admin/orders'),
  getAdminProducts: () => request<Product[]>('/admin/products'),
  updateAdminProductStock: (productId: string, stock: number) =>
    request<Product>(`/admin/products/${encodeURIComponent(productId)}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ stock }),
    }),
  updateAdminOrderStatus: (orderId: string, status: OrderStatus) =>
    request<Order>(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  deleteAdminUser: (userId: string) =>
    request<null>(`/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  downloadAdminReportCsv: async (type: 'orders' | 'inventory' | 'customers') => {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(`${API_BASE}/admin/reports/${type}`, {
      credentials: 'include',
      headers,
    });
    if (!res.ok) throw new ApiError('Failed to export report.', res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fashionhub-${type}-report.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Newsletter
  subscribeNewsletter: (email: string) =>
    request<{ email: string; alreadySubscribed: boolean }>('/newsletter/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
};
