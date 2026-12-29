# FashionHub — Full-Stack E-Commerce Application

Full-stack fashion e-commerce platform built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Node.js + Express + PostgreSQL + Prisma ORM** on the backend, preserving the existing FashionHub editorial storefront design and mobile responsiveness.

## Architecture & Stack

- **Frontend (Vercel):** React 19, Vite, Tailwind CSS, Lucide icons (`/src/`)
- **Backend (Render or local):** Node.js, Express, JWT (Bearer + HTTP-only cookie), bcryptjs, Multer, Cloudinary, Razorpay (`/backend/`)
- **Database:** PostgreSQL managed with **Prisma ORM** (`/prisma/schema.prisma`) — includes all 14 core relational tables:
  1. `users`
  2. `categories`
  3. `products`
  4. `product_images`
  5. `cart`
  6. `cart_items`
  7. `wishlist`
  8. `addresses`
  9. `orders`
  10. `order_items`
  11. `payments`
  12. `reviews` (verified purchasers only, duplicate-prevented)
  13. `coupons`
  14. `coupon_usage`
  *(plus `newsletter_subscribers`)*
- **Local fallback mode:** When `DATABASE_URL` is unset during local development, the backend automatically falls back to a local JSON store (`backend/data/fashionhub-db.json`) so the entire app still runs out of the box.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values (especially `DATABASE_URL` and `JWT_SECRET`).
3. Generate the Prisma client, run migrations, and seed sample data:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```
   Starter coupons created by the seed script:
   - `WELCOME10` — 10% off orders above ₹999 (max ₹500)
   - `SAVE250` — Flat ₹250 off orders above ₹1,999
4. Start the full-stack dev server:
   ```bash
   npm run dev
   ```
   Or run the standalone backend API:
   ```bash
   npm run dev:api
   ```

## Environment Variables

See [.env.example](.env.example):

```env
# Frontend (Vercel) — point to your Render backend URL
VITE_API_URL=https://fashionhub-api.onrender.com

# Backend (Render / Local)
PORT=3000
NODE_ENV=production
FRONTEND_URL=https://fashion-shop-e-commerce.vercel.app
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/fashionhub?schema=public
JWT_SECRET=<strong-random-secret>
JWT_EXPIRES_IN=7d
ADMIN_EMAIL=
ADMIN_PASSCODE=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

## Production Deployment

### 1. Hosted PostgreSQL
Create a PostgreSQL database (Render PostgreSQL, Neon, Supabase, or Railway) and copy its connection string as `DATABASE_URL`.

### 2. Backend on Render
A ready-to-use [`render.yaml`](render.yaml) is included:
- **Build Command:** `npm install && npx prisma generate && npx prisma migrate deploy`
- **Start Command:** `npx tsx backend/server.ts`
- **Health Check Path:** `/api/health`
- Add `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `CLOUDINARY_*`, and `RAZORPAY_*` in Render Environment Variables.
- After the first deploy, seed the catalog once from Render Shell: `npm run prisma:seed`.

### 3. Frontend on Vercel
- Set `VITE_API_URL` in **Vercel Project → Settings → Environment Variables** to your Render backend URL (e.g. `https://fashionhub-api.onrender.com`).
- Redeploy the frontend. Every auth/cart/wishlist/order/coupon request uses `credentials: 'include'` (HTTP-only cookie) and Bearer token headers.

## Key API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET/PUT /api/auth/profile`, `PUT /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Products & Categories:** `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`, `GET/POST /api/products/:id/reviews`, `GET/POST /api/categories`, `DELETE /api/categories/:id`
- **Cart & Wishlist:** `GET /api/cart`, `POST /api/cart` (`/add`), `PUT /api/cart/:productId` (`/update`), `DELETE /api/cart/:productId` (`/remove/:productId`), `DELETE /api/cart/clear`, `GET /api/wishlist`, `POST /api/wishlist` (`/add`), `DELETE /api/wishlist/:productId` (`/remove/:productId`)
- **Addresses & Coupons:** `GET/POST /api/addresses`, `PUT/DELETE /api/addresses/:id`, `GET /api/coupons/active`, `POST /api/coupons/validate`, `GET/POST /api/coupons` (Admin), `PUT/DELETE /api/coupons/:id` (Admin)
- **Orders & Payments:** `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/:id`, `PUT /api/orders/:id/cancel`, `PUT /api/orders/:id/status` (Admin), `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/failed`, `POST /api/payments/webhook`
- **Admin & Health:** `GET /api/admin/dashboard`, `GET /api/admin/customers`, `GET /api/admin/orders`, `PUT /api/admin/orders/:id/status`, `GET /api/admin/products`, `GET /api/health`
