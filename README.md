# FashionHub

Full-stack fashion e-commerce storefront and secure Express MVC backend API built with React, Vite, Tailwind CSS, Node.js, Express, Mongoose (MongoDB Atlas), JWT, bcryptjs, Multer, Cloudinary, and Razorpay.

## Architecture

- **`/server.ts`** — Unified full-stack server mounting the FashionHub Express API and Vite middleware on port `3000`.
- **`/backend/`** — Modular MVC backend:
  - `config/` — Environment, MongoDB Atlas (`db.ts`), Cloudinary, and Razorpay setup
  - `models/` — All 7 Mongoose schemas (`User`, `Product`, `Category`, `Cart`, `Wishlist`, `Order`, `Review`) + shared types
  - `controllers/` — Request handlers for auth, products, categories, cart, wishlist, orders, reviews, payments, admin, and newsletter
  - `routes/` — Versioned `/api/*` Express routers with `express-validator` rules
  - `middleware/` — JWT verification, role-based access control, Helmet/CORS/rate-limiting, Multer image upload validation, and error handling
  - `services/` — Transactional store persistence (MongoDB Atlas when `MONGODB_URI` is set, atomic local JSON fallback otherwise), Razorpay HMAC verification, and Cloudinary media uploads
  - `utils/` — Pure pricing/shipping calculators (unit-tested in `pricing.test.ts`), security sanitizers, consistent JSON responses, and sample seed data
  - `uploads/` — Confined directory for validated local product image uploads
- **`/src/`** — React storefront featuring homepage, filterable shop catalog, product detail modal with customer reviews, cart & wishlist drawers, Razorpay/COD checkout, account & order history modal, and admin dashboard.

## Environment Variables

Configure these in `.env` (or Settings → Secrets) without committing live secrets:

```env
PORT=3000
MONGODB_URI=
JWT_SECRET=
FRONTEND_URL=
ADMIN_EMAIL=
ADMIN_PASSCODE=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

## API Endpoints

### Auth
- `POST /api/auth/register` — Register a customer account (returns JWT)
- `POST /api/auth/login` — Sign in with email & password
- `GET /api/auth/profile` — Get authenticated user profile
- `PUT /api/auth/profile` — Update name, phone, or address
- `POST /api/auth/forgot-password` — Generate expiring password reset token
- `POST /api/auth/reset-password` — Reset password using valid token
- `GET /api/auth/admin/status` — Check first-run admin setup availability
- `POST /api/auth/admin/setup` — One-time initial admin claim (locks permanently once claimed)

### Products & Reviews
- `GET /api/products` — List with `?search=&category=&size=&minPrice=&maxPrice=&offers=true&sort=&page=&limit=`
- `GET /api/products/search?q=` — Search products by keyword
- `GET /api/products/category/:category` — Filter by category
- `GET /api/products/:id` — Product details with reviews
- `POST /api/products` — Create product with optional image upload (Admin)
- `PUT /api/products/:id` — Update product (Admin)
- `DELETE /api/products/:id` — Delete product (Admin)
- `GET /api/products/:id/reviews` — List product reviews
- `POST /api/products/:id/reviews` — Submit review (Auth)

### Cart & Wishlist
- `GET /api/cart` — Get server-calculated cart totals & shipping
- `POST /api/cart/add` — Add item with stock validation
- `PUT /api/cart/update` — Update quantity
- `DELETE /api/cart/remove/:productId` — Remove item
- `DELETE /api/cart/clear` — Clear bag
- `GET /api/wishlist` — Get saved products
- `POST /api/wishlist/add` — Save product
- `DELETE /api/wishlist/remove/:productId` — Remove product

### Orders & Payments (Razorpay)
- `POST /api/orders` — Create server-verified order from cart (`razorpay` or `cod`)
- `GET /api/orders/my-orders` — Customer order history
- `GET /api/orders/:id` — Order detail (owner or admin)
- `GET /api/orders` — All orders (Admin)
- `PUT /api/orders/:id/status` — Update fulfillment status (Admin)
- `PUT /api/orders/:id/cancel` — Cancel order & restore inventory
- `POST /api/payments/create-order` — Create Razorpay order
- `POST /api/payments/verify` — Verify HMAC SHA-256 payment signature & deduct stock
- `POST /api/payments/failed` — Mark payment failure
- `POST /api/payments/webhook` — Idempotent Razorpay webhook verification

### Admin & Newsletter
- `GET /api/admin/dashboard` — Revenue, sales, product, user, order KPIs & recent orders
- `GET /api/admin/users` — List registered users
- `GET /api/admin/orders` — List all orders
- `GET /api/admin/products` — List all products
- `PUT /api/admin/orders/:id/status` — Update order status
- `DELETE /api/admin/users/:id` — Remove user account
- `POST /api/newsletter/subscribe` — Subscribe email to FashionHub updates
- `GET /api/health` — API health and integration mode summary

## Testing & Verification

Run unit tests for pure pricing, shipping, discount, and security helpers:

```bash
npx tsx --test backend/utils/pricing.test.ts
```

Before sharing or deploying, claim the initial administrator password through **Store Admin → Claim Admin** or set `ADMIN_EMAIL` and `ADMIN_PASSCODE` in your environment secrets.
