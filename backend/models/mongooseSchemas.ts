import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const categorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    icon: { type: String, default: 'grid' },
  },
  { versionKey: false }
);

const productSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, default: null, min: 0 },
    category: { type: String, required: true, lowercase: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true },
    images: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    featured: { type: Boolean, default: false },
    trending: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const cartSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, unique: true, index: true },
    products: [
      {
        _id: false,
        productId: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        selectedSize: { type: String, default: 'M' },
        selectedColor: { type: String, default: 'Black' },
      },
    ],
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const wishlistSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, unique: true, index: true },
    products: { type: [String], default: [] },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const orderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    products: [
      {
        _id: false,
        productId: { type: String, required: true },
        name: { type: String, required: true },
        brand: { type: String, required: true },
        image: { type: String, default: '' },
        unitPrice: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
        selectedSize: { type: String, default: 'M' },
        selectedColor: { type: String, default: 'Black' },
      },
    ],
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, default: 'India' },
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
    razorpayOrderId: { type: String, default: null, index: true },
    razorpayPaymentId: { type: String, default: null },
    stockDeducted: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const reviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    productId: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const newsletterSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const paymentEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true },
    status: { type: String, required: true },
    processedAt: { type: String, required: true },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const CategoryModel = mongoose.models.Category || mongoose.model('Category', categorySchema);
export const ProductModel = mongoose.models.Product || mongoose.model('Product', productSchema);
export const CartModel = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
export const WishlistModel = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', orderSchema);
export const ReviewModel = mongoose.models.Review || mongoose.model('Review', reviewSchema);
export const NewsletterModel = mongoose.models.Newsletter || mongoose.model('Newsletter', newsletterSchema);
export const PaymentEventModel =
  mongoose.models.PaymentEvent || mongoose.model('PaymentEvent', paymentEventSchema);
