export type UserRole = 'customer' | 'admin';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface AddressRecord extends ShippingAddress {
  id: string;
  userId: string;
  label: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  role: UserRole;
  isBlocked?: boolean;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, 'password' | 'resetTokenHash' | 'resetTokenExpiresAt'>;

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  icon: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  categoryId?: string;
  brand: string;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  rating: number;
  reviewCount: number;
  featured?: boolean;
  trending?: boolean;
  newArrival?: boolean;
  bestSeller?: boolean;
  createdAt: string;
}

export interface CartItem {
  id?: string;
  productId: string;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
}

export interface CartRecord {
  id: string;
  userId: string;
  products: CartItem[];
  updatedAt: string;
}

export interface WishlistRecord {
  id: string;
  userId: string;
  products: string[];
  updatedAt: string;
}

export type PaymentMethod = 'razorpay' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export interface OrderItem {
  productId: string;
  name: string;
  brand: string;
  image: string;
  unitPrice: number;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  products: OrderItem[];
  shippingAddress: ShippingAddress;
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  stockDeducted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: string;
  method: PaymentMethod;
  amount: number;
  currency: string;
  status: PaymentStatus;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  razorpaySignature?: string | null;
  webhookEventId?: string | null;
  failureReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  userName: string;
  productId: string;
  orderId?: string | null;
  rating: number;
  comment: string;
  verifiedPurchase?: boolean;
  createdAt: string;
}

export type CouponType = 'percentage' | 'fixed';

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: CouponType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface CouponUsageRecord {
  id: string;
  couponId: string;
  userId: string;
  orderId: string;
  discountAmount: number;
  usedAt: string;
}

export interface NewsletterRecord {
  id: string;
  email: string;
  createdAt: string;
}

export interface PaymentEventRecord {
  eventId: string;
  orderId: string;
  status: string;
  processedAt: string;
}

export interface StoreDatabase {
  users: UserRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  carts: CartRecord[];
  wishlists: WishlistRecord[];
  addresses: AddressRecord[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  reviews: ReviewRecord[];
  coupons: CouponRecord[];
  couponUsages: CouponUsageRecord[];
  newsletter: NewsletterRecord[];
  paymentEvents: PaymentEventRecord[];
}
