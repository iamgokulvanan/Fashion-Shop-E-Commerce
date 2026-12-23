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

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  role: UserRole;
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
  brand: string;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  rating: number;
  reviewCount: number;
  featured?: boolean;
  trending?: boolean;
  createdAt: string;
}

export interface CartItem {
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
export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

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

export interface ReviewRecord {
  id: string;
  userId: string;
  userName: string;
  productId: string;
  rating: number;
  comment: string;
  createdAt: string;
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
  orders: OrderRecord[];
  reviews: ReviewRecord[];
  newsletter: NewsletterRecord[];
  paymentEvents: PaymentEventRecord[];
}
