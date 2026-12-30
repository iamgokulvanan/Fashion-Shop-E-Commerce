// backend/app.ts
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import fs4 from "fs";
import helmet from "helmet";

// backend/config/prisma.ts
import { PrismaClient } from "@prisma/client";

// backend/config/env.ts
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();
var ephemeralJwtSecret = crypto.randomBytes(32).toString("hex");
var ephemeralWebhookSecret = crypto.randomBytes(24).toString("hex");
var env = {
  port: Number(process.env.PORT) || 3e3,
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: (process.env.DATABASE_URL || "").trim(),
  jwtSecret: (process.env.JWT_SECRET || "").trim() || ephemeralJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  cookieName: "fh_access_token",
  frontendUrl: (process.env.FRONTEND_URL || process.env.APP_URL || "").trim(),
  adminEmail: (process.env.ADMIN_EMAIL || "iamgokulvanan@gmail.com").trim().toLowerCase(),
  adminPasscode: (process.env.ADMIN_PASSCODE || "").trim(),
  cloudinary: {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY || "").trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET || "").trim()
  },
  razorpay: {
    keyId: (process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim() || ephemeralWebhookSecret,
    isLiveConfigured: Boolean(
      (process.env.RAZORPAY_KEY_ID || "").trim() && (process.env.RAZORPAY_KEY_SECRET || "").trim()
    )
  },
  hasPersistentJwtSecret: Boolean((process.env.JWT_SECRET || "").trim()),
  isCloudinaryConfigured: Boolean(
    (process.env.CLOUDINARY_CLOUD_NAME || "").trim() && (process.env.CLOUDINARY_API_KEY || "").trim() && (process.env.CLOUDINARY_API_SECRET || "").trim()
  )
};

// backend/config/prisma.ts
var globalForPrisma = globalThis;
var prismaInstance = globalForPrisma.prisma || null;
function getPrisma() {
  if (!env.databaseUrl) return null;
  if (!prismaInstance) {
    try {
      prismaInstance = new PrismaClient({
        log: env.nodeEnv === "development" ? ["warn", "error"] : ["error"]
      });
      if (env.nodeEnv !== "production") {
        globalForPrisma.prisma = prismaInstance;
      }
    } catch (err) {
      console.warn("Could not initialize PrismaClient:", err.message);
      return null;
    }
  }
  return prismaInstance;
}
var prisma = new Proxy({}, {
  get(_target, prop) {
    const client = getPrisma();
    if (!client) {
      throw new Error("DATABASE_URL is not configured.");
    }
    const value = client[prop];
    return typeof value === "function" ? value.bind(client) : value;
  }
});
var dbConnected = false;
var connectAttemptPromise = null;
async function connectDatabase() {
  if (!env.databaseUrl) {
    dbConnected = false;
    return false;
  }
  const client = getPrisma();
  if (!client) {
    dbConnected = false;
    return false;
  }
  if (dbConnected) return true;
  if (connectAttemptPromise) return connectAttemptPromise;
  connectAttemptPromise = client.$connect().then(() => {
    dbConnected = true;
    console.log("PostgreSQL connected via Prisma ORM.");
    return true;
  }).catch((err) => {
    console.warn(
      "PostgreSQL connection failed; using local fallback store.",
      err.message
    );
    dbConnected = false;
    connectAttemptPromise = null;
    return false;
  });
  return connectAttemptPromise;
}
function isPostgresConnected() {
  return dbConnected;
}

// backend/utils/apiResponse.ts
function sendSuccess(res, statusCode, message, data, meta) {
  const payload = {
    success: true,
    message,
    ...data !== void 0 ? { data } : {},
    ...meta !== void 0 ? { meta } : {}
  };
  return res.status(statusCode).json(payload);
}
function sendError(res, statusCode, message, errors) {
  const payload = {
    success: false,
    message,
    ...errors && errors.length ? { errors } : {}
  };
  return res.status(statusCode).json(payload);
}

// backend/middleware/errorHandler.ts
function notFoundHandler(req, res) {
  sendError(res, 404, `API route not found: ${req.method} ${req.originalUrl}`);
}
function errorHandler(err, _req, res, _next) {
  if (err.code === "LIMIT_FILE_SIZE") {
    sendError(res, 413, "Uploaded image exceeds the 5MB size limit.");
    return;
  }
  if (err.message && err.message.includes("Only JPEG, PNG, and WebP images")) {
    sendError(res, 400, err.message);
    return;
  }
  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  const safeMessage = statusCode >= 500 ? "An unexpected server error occurred. Please try again." : err.message;
  if (statusCode >= 500) {
    console.error("[FashionHub API Error]", err.message);
  }
  sendError(res, statusCode, safeMessage);
}

// backend/middleware/rateLimiter.ts
import { rateLimit } from "express-rate-limit";
var apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please slow down and try again shortly." }
});
var authLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Please try again later." }
});
var paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many payment requests. Please wait a moment." }
});

// backend/middleware/upload.ts
import crypto2 from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
var UPLOADS_DIR = process.env.VERCEL ? path.join(os.tmpdir(), "fashionhub-uploads") : path.resolve(process.cwd(), "backend/uploads");
function ensureUploadsDir() {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {
  }
}
ensureUploadsDir();
var ALLOWED_MIME_TYPES = /* @__PURE__ */ new Map([
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"]
]);
var storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadsDir();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES.get(file.mimetype) || ".jpg";
    const safeName = `fh-${Date.now()}-${crypto2.randomBytes(6).toString("hex")}${ext}`;
    cb(null, safeName);
  }
});
var imageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error("Only JPEG, PNG, and WebP images are allowed."));
      return;
    }
    cb(null, true);
  }
});

// backend/routes/index.ts
import { Router as Router12 } from "express";

// backend/routes/addressRoutes.ts
import { Router } from "express";
import { body } from "express-validator";

// backend/services/storeService.ts
import fs2 from "fs";
import os2 from "os";
import path3 from "path";

// backend/utils/seedData.ts
var SEED_CATEGORIES = [
  {
    id: "cat_men",
    slug: "men",
    name: "Men",
    description: "Tailored essentials, oversized shirts, and modern menswear.",
    image: "/assets/fashionhub/prod-mens-shirt.jpg",
    icon: "shirt"
  },
  {
    id: "cat_women",
    slug: "women",
    name: "Women",
    description: "Refined silhouettes, midi dresses, and everyday staples.",
    image: "/assets/fashionhub/prod-womens-dress.jpg",
    icon: "dress"
  },
  {
    id: "cat_kids",
    slug: "kids",
    name: "Kids",
    description: "Soft organic cotton hoodies and durable playwear.",
    image: "/assets/fashionhub/prod-kids-hoodie.jpg",
    icon: "kids"
  },
  {
    id: "cat_shoes",
    slug: "shoes",
    name: "Shoes",
    description: "Minimal leather sneakers and versatile daily footwear.",
    image: "/assets/fashionhub/prod-sneakers.jpg",
    icon: "shoes"
  },
  {
    id: "cat_bags",
    slug: "bags",
    name: "Bags",
    description: "Structured leather handbags and travel carryalls.",
    image: "/assets/fashionhub/prod-handbag.jpg",
    icon: "bag"
  },
  {
    id: "cat_watches",
    slug: "watches",
    name: "Watches",
    description: "Minimalist smartwatches and classic everyday timepieces.",
    image: "/assets/fashionhub/prod-smartwatch.jpg",
    icon: "watch"
  },
  {
    id: "cat_accessories",
    slug: "accessories",
    name: "Accessories",
    description: "Polarized sunglasses, belts, and curated finishing touches.",
    image: "/assets/fashionhub/hero-models.jpg",
    icon: "glasses"
  },
  {
    id: "cat_hats",
    slug: "hats",
    name: "Hats",
    description: "Structured cotton caps and breathable weekend hats.",
    image: "/assets/fashionhub/promo-rack.jpg",
    icon: "hat"
  }
];
var SEED_PRODUCTS = [
  {
    id: "prod_mens_oversized_shirt",
    name: "Men's Oversized Shirt",
    description: "Relaxed-fit matte black twill overshirt crafted from breathable combed cotton. Designed with dual chest flap pockets and tonal snap buttons for effortless layering.",
    price: 1999,
    discountPrice: 1399,
    category: "men",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/prod-mens-shirt.jpg"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["Charcoal Black", "Sand", "Olive"],
    stock: 42,
    rating: 4.5,
    reviewCount: 2540,
    featured: true,
    trending: true,
    createdAt: "2026-10-12T08:00:00.000Z"
  },
  {
    id: "prod_womens_midi_dress",
    name: "Women's Midi Dress",
    description: "Deep wine crepe midi dress featuring a tailored waist belt, soft V-neckline, and fluid drape that transitions seamlessly from daytime outings to evening dinners.",
    price: 1999,
    discountPrice: 1499,
    category: "women",
    brand: "Atelier Aura",
    images: ["/assets/fashionhub/prod-womens-dress.jpg"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["Burgundy", "Ivory", "Midnight"],
    stock: 35,
    rating: 4.6,
    reviewCount: 1820,
    featured: true,
    trending: true,
    createdAt: "2026-10-14T10:30:00.000Z"
  },
  {
    id: "prod_kids_hoodie",
    name: "Kids Hoodie",
    description: "Ultra-soft brushed fleece pullover hoodie in pine green with a roomy kangaroo pocket and double-lined hood for warm, durable everyday wear.",
    price: 999,
    discountPrice: null,
    category: "kids",
    brand: "Little Loom",
    images: ["/assets/fashionhub/prod-kids-hoodie.jpg"],
    sizes: ["4-5Y", "6-7Y", "8-9Y", "10-12Y"],
    colors: ["Pine Green", "Heather Grey", "Navy"],
    stock: 50,
    rating: 4.7,
    reviewCount: 1210,
    featured: true,
    trending: true,
    createdAt: "2026-10-16T12:00:00.000Z"
  },
  {
    id: "prod_classic_sneakers",
    name: "Classic Sneakers",
    description: "Crisp white low-top sneakers with supple matte vegan leather uppers, subtle taupe heel counter, and cushioned cupsole engineered for all-day comfort.",
    price: 2499,
    discountPrice: null,
    category: "shoes",
    brand: "Stride Lab",
    images: ["/assets/fashionhub/prod-sneakers.jpg"],
    sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"],
    colors: ["White / Taupe", "Triple White"],
    stock: 28,
    rating: 4.6,
    reviewCount: 980,
    featured: true,
    trending: true,
    createdAt: "2026-10-18T09:15:00.000Z"
  },
  {
    id: "prod_leather_handbag",
    name: "Leather Handbag",
    description: "Structured pebbled black tote handbag with brushed gold hardware, interior zip divider, reinforced top handles, and detachable crossbody strap.",
    price: 2999,
    discountPrice: null,
    category: "bags",
    brand: "Maison Noir",
    images: ["/assets/fashionhub/prod-handbag.jpg"],
    sizes: ["One Size"],
    colors: ["Obsidian Black", "Cognac", "Taupe"],
    stock: 22,
    rating: 4.5,
    reviewCount: 720,
    featured: true,
    trending: true,
    createdAt: "2026-10-20T14:20:00.000Z"
  },
  {
    id: "prod_smart_watch",
    name: "Smart Watch",
    description: "Sleek matte graphite smartwatch with edge-to-edge AMOLED display, 10-day battery life, heart-rate and sleep tracking, and quick-swap silicone strap.",
    price: 3499,
    discountPrice: null,
    category: "watches",
    brand: "Tempo Core",
    images: ["/assets/fashionhub/prod-smartwatch.jpg"],
    sizes: ["41mm", "45mm"],
    colors: ["Graphite", "Champagne", "Sand"],
    stock: 30,
    rating: 4.6,
    reviewCount: 640,
    featured: true,
    trending: true,
    createdAt: "2026-10-22T11:45:00.000Z"
  },
  {
    id: "prod_neutral_capsule_rack",
    name: "Relaxed Linen Button-Down",
    description: "Airy warm-sand garment-washed linen shirt cut in a modern relaxed silhouette. Ideal for travel, brunch, and effortless layering.",
    price: 2199,
    discountPrice: 1299,
    category: "men",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/promo-rack.jpg"],
    sizes: ["S", "M", "L", "XL"],
    colors: ["Warm Sand", "Camel", "Charcoal"],
    stock: 31,
    rating: 4.7,
    reviewCount: 412,
    featured: false,
    trending: false,
    createdAt: "2026-10-24T08:30:00.000Z"
  },
  {
    id: "prod_textured_knit_sweater",
    name: "Oatmeal Fisherman Knit",
    description: "Cozy waffle-knit pullover spun from soft cotton-blend yarn with ribbed cuffs and drop shoulders for an understated editorial silhouette.",
    price: 2599,
    discountPrice: 1699,
    category: "women",
    brand: "Atelier Aura",
    images: ["/assets/fashionhub/hero-models.jpg"],
    sizes: ["XS", "S", "M", "L"],
    colors: ["Oatmeal", "Stone", "Espresso"],
    stock: 19,
    rating: 4.8,
    reviewCount: 308,
    featured: false,
    trending: false,
    createdAt: "2026-10-25T15:00:00.000Z"
  },
  {
    id: "prod_acetate_sunglasses",
    name: "Wayfarer Polarized Shades",
    description: "Hand-finished dark acetate sunglasses fitted with UV400 polarized lenses and reinforced five-barrel hinges for lasting optical clarity.",
    price: 1599,
    discountPrice: 999,
    category: "accessories",
    brand: "Optica Form",
    images: ["/assets/fashionhub/hero-models.jpg"],
    sizes: ["Standard"],
    colors: ["Matte Black", "Tortoise"],
    stock: 46,
    rating: 4.5,
    reviewCount: 520,
    featured: false,
    trending: false,
    createdAt: "2026-10-26T10:15:00.000Z"
  },
  {
    id: "prod_gift_curated_box",
    name: "Signature Gift Set",
    description: "Curated FashionHub gift edition presented in a matte champagne box finished with a grosgrain black ribbon. Includes silk pocket square and cardholder.",
    price: 2799,
    discountPrice: 1999,
    category: "accessories",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/promo-gift.jpg"],
    sizes: ["One Size"],
    colors: ["Champagne / Black"],
    stock: 25,
    rating: 4.9,
    reviewCount: 196,
    featured: false,
    trending: false,
    createdAt: "2026-10-28T09:00:00.000Z"
  },
  {
    id: "prod_weekend_cap",
    name: "Washed Twill Bucket Hat",
    description: "Structured mid-weight cotton bucket hat with tonal topstitching and breathable internal sweatband for sunny commutes and weekends.",
    price: 899,
    discountPrice: 649,
    category: "hats",
    brand: "Nordic Loom",
    images: ["/assets/fashionhub/promo-rack.jpg"],
    sizes: ["S/M", "L/XL"],
    colors: ["Khaki", "Black", "Stone"],
    stock: 60,
    rating: 4.4,
    reviewCount: 285,
    featured: false,
    trending: false,
    createdAt: "2026-10-29T16:10:00.000Z"
  },
  {
    id: "prod_kids_mini_runner",
    name: "Everyday Canvas Sneakers",
    description: "Lightweight breathable sneakers built with cushioned memory insoles and grippy rubber outsoles for active school days.",
    price: 1499,
    discountPrice: 1099,
    category: "kids",
    brand: "Stride Lab",
    images: ["/assets/fashionhub/prod-sneakers.jpg"],
    sizes: ["UK 1", "UK 2", "UK 3", "UK 4"],
    colors: ["Chalk White", "Cloud Grey"],
    stock: 24,
    rating: 4.6,
    reviewCount: 164,
    featured: false,
    trending: false,
    createdAt: "2026-11-01T08:00:00.000Z"
  },
  {
    id: "prod_mens_oxford_shirt",
    name: "Classic Oxford Dress Shirt",
    description: "Crisp tailored Oxford cotton shirt with mother-of-pearl buttons, structured collar, and breathable all-day weave designed for office and evening wear.",
    price: 1799,
    discountPrice: 1299,
    category: "men",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/prod-oxford-shirt.jpg"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["Navy", "Sky Blue", "Ivory", "Charcoal Black", "Olive"],
    stock: 48,
    rating: 4.7,
    reviewCount: 840,
    featured: true,
    trending: false,
    createdAt: "2026-11-03T09:00:00.000Z"
  },
  {
    id: "prod_mens_linen_resort_shirt",
    name: "Resort Collar Linen Shirt",
    description: "Lightweight camp-collar linen blend shirt with relaxed drape and soft garment wash for effortless weekend styling.",
    price: 1699,
    discountPrice: 1199,
    category: "men",
    brand: "Nordic Loom",
    images: ["/assets/fashionhub/promo-rack.jpg"],
    sizes: ["S", "M", "L", "XL"],
    colors: ["Sand", "Sage", "Terracotta", "Sky Blue", "Charcoal Black"],
    stock: 36,
    rating: 4.6,
    reviewCount: 512,
    featured: false,
    trending: true,
    createdAt: "2026-11-04T11:30:00.000Z"
  },
  {
    id: "prod_mens_flannel_overshirt",
    name: "Brushed Flannel Overshirt",
    description: "Heavyweight brushed cotton overshirt with dual chest pockets and soft interior finish. Layer over tees or knits in cooler evenings.",
    price: 2299,
    discountPrice: 1599,
    category: "men",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/prod-mens-shirt-olive.jpg"],
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Olive", "Burgundy", "Navy", "Charcoal Black"],
    stock: 29,
    rating: 4.8,
    reviewCount: 620,
    featured: true,
    trending: false,
    createdAt: "2026-11-05T10:00:00.000Z"
  },
  {
    id: "prod_womens_silk_blouse",
    name: "Satin Wrap Evening Dress",
    description: "Luminous fluid satin wrap dress with cuffed sleeves and cinched waist tie crafted for celebrations and dinner evenings.",
    price: 2899,
    discountPrice: 1999,
    category: "women",
    brand: "Atelier Aura",
    images: ["/assets/fashionhub/prod-satin-wrap-dress.jpg"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["Burgundy", "Emerald", "Dusty Rose", "Midnight", "Champagne"],
    stock: 27,
    rating: 4.8,
    reviewCount: 735,
    featured: true,
    trending: true,
    createdAt: "2026-11-06T12:15:00.000Z"
  },
  {
    id: "prod_womens_knit_cardigan",
    name: "Relaxed Cotton Cardigan",
    description: "Soft mid-gauge knit cardigan with tortoiseshell buttons and ribbed hem, ideal for layering across transitional seasons.",
    price: 1899,
    discountPrice: 1349,
    category: "women",
    brand: "Atelier Aura",
    images: ["/assets/fashionhub/hero-models.jpg"],
    sizes: ["XS", "S", "M", "L"],
    colors: ["Oatmeal", "Dusty Rose", "Sage", "Espresso"],
    stock: 34,
    rating: 4.6,
    reviewCount: 418,
    featured: false,
    trending: false,
    createdAt: "2026-11-07T09:40:00.000Z"
  },
  {
    id: "prod_womens_pleated_skirt",
    name: "Tailored Pleated Midi Dress",
    description: "Architectural knife-pleat midi silhouette in crease-resistant georgette with subtle sheen and breathable cotton lining.",
    price: 2499,
    discountPrice: 1799,
    category: "women",
    brand: "Maison Noir",
    images: ["/assets/fashionhub/prod-womens-dress-midnight.jpg"],
    sizes: ["XS", "S", "M", "L"],
    colors: ["Navy", "Burgundy", "Olive", "Sand"],
    stock: 21,
    rating: 4.5,
    reviewCount: 389,
    featured: false,
    trending: false,
    createdAt: "2026-11-08T14:00:00.000Z"
  },
  {
    id: "prod_kids_graphic_hoodie",
    name: "Organic Fleece Zip Hoodie",
    description: "Easy full-zip organic cotton hoodie with smooth chin guard, kangaroo pockets, and soft brushed lining built for everyday play.",
    price: 1199,
    discountPrice: 899,
    category: "kids",
    brand: "Little Loom",
    images: ["/assets/fashionhub/prod-kids-hoodie-navy.jpg"],
    sizes: ["4-5Y", "6-7Y", "8-9Y", "10-12Y"],
    colors: ["Pine Green", "Navy", "Terracotta", "Heather Grey"],
    stock: 44,
    rating: 4.7,
    reviewCount: 510,
    featured: false,
    trending: false,
    createdAt: "2026-11-09T08:30:00.000Z"
  },
  {
    id: "prod_shoes_court_classic",
    name: "Minimalist Court Trainers",
    description: "Low-profile everyday court trainers featuring padded collars, durable stitched cupsoles, and water-repellent matte uppers.",
    price: 2799,
    discountPrice: 1999,
    category: "shoes",
    brand: "Stride Lab",
    images: ["/assets/fashionhub/prod-sneakers-white.jpg"],
    sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"],
    colors: ["Triple White", "Charcoal Black", "Sand", "Navy"],
    stock: 32,
    rating: 4.8,
    reviewCount: 690,
    featured: true,
    trending: false,
    createdAt: "2026-11-10T10:15:00.000Z"
  },
  {
    id: "prod_bags_crossbody_tote",
    name: "Everyday Crossbody Satchel",
    description: "Compact structured satchel crafted from pebbled vegan leather with magnetic flap closure, inner zip pocket, and adjustable strap.",
    price: 2299,
    discountPrice: 1599,
    category: "bags",
    brand: "Maison Noir",
    images: ["/assets/fashionhub/prod-handbag-cognac.jpg"],
    sizes: ["One Size"],
    colors: ["Cognac", "Obsidian Black", "Burgundy", "Taupe"],
    stock: 26,
    rating: 4.7,
    reviewCount: 445,
    featured: false,
    trending: false,
    createdAt: "2026-11-11T15:00:00.000Z"
  },
  {
    id: "prod_watches_chronograph",
    name: "Heritage Steel Smartwatch",
    description: "Refined minimalist smartwatch with scratch-resistant curved glass, stainless bezel, fitness metrics, and 14-day standby.",
    price: 4499,
    discountPrice: 3199,
    category: "watches",
    brand: "Tempo Core",
    images: ["/assets/fashionhub/prod-smartwatch-champagne.jpg"],
    sizes: ["41mm", "45mm"],
    colors: ["Champagne", "Graphite", "Navy", "Sand"],
    stock: 19,
    rating: 4.9,
    reviewCount: 530,
    featured: true,
    trending: false,
    createdAt: "2026-11-12T09:00:00.000Z"
  },
  {
    id: "prod_accessories_gift_duo",
    name: "Essential Cardholder & Tie Set",
    description: "Curated luxury gift box featuring a slim vegan-leather cardholder and woven silk accessory wrapped in satin ribbon.",
    price: 1999,
    discountPrice: 1399,
    category: "accessories",
    brand: "FashionHub Studio",
    images: ["/assets/fashionhub/promo-gift.jpg"],
    sizes: ["One Size"],
    colors: ["Champagne / Black", "Burgundy", "Navy"],
    stock: 38,
    rating: 4.8,
    reviewCount: 274,
    featured: false,
    trending: false,
    createdAt: "2026-11-13T11:20:00.000Z"
  },
  {
    id: "prod_hats_classic_cap",
    name: "Structured Twill Baseball Cap",
    description: "Six-panel brushed cotton cap with curved brim, breathable eyelets, and antique brass back adjuster for clean daily wear.",
    price: 799,
    discountPrice: 549,
    category: "hats",
    brand: "Nordic Loom",
    images: ["/assets/fashionhub/promo-rack.jpg"],
    sizes: ["One Size"],
    colors: ["Black", "Olive", "Navy", "Sand", "Burgundy"],
    stock: 65,
    rating: 4.5,
    reviewCount: 392,
    featured: false,
    trending: false,
    createdAt: "2026-11-14T16:45:00.000Z"
  }
];
var SEED_REVIEWS = [
  {
    id: "rev_1",
    userId: "seed_user_1",
    userName: "Aarav Mehta",
    productId: "prod_mens_oversized_shirt",
    rating: 5,
    comment: "Heavyweight cotton feels far above the price point. The relaxed drape looks sharp over a white tee.",
    createdAt: "2026-11-12T10:15:00.000Z"
  },
  {
    id: "rev_2",
    userId: "seed_user_2",
    userName: "Diya Krishnan",
    productId: "prod_womens_midi_dress",
    rating: 5,
    comment: "Rich burgundy tone matches the photos closely and the waist fit is genuinely flattering.",
    createdAt: "2026-11-15T14:40:00.000Z"
  },
  {
    id: "rev_3",
    userId: "seed_user_3",
    userName: "Rohan Nair",
    productId: "prod_classic_sneakers",
    rating: 4,
    comment: "Clean silhouette that pairs with denim and chinos alike. True to UK sizing.",
    createdAt: "2026-11-18T09:20:00.000Z"
  },
  {
    id: "rev_4",
    userId: "seed_user_4",
    userName: "Meera Iyer",
    productId: "prod_leather_handbag",
    rating: 5,
    comment: "Holds its structured shape beautifully and fits my tablet, wallet, and sunglasses easily.",
    createdAt: "2026-11-20T18:05:00.000Z"
  }
];

// backend/utils/security.ts
import crypto3 from "crypto";
import path2 from "path";
function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto3.timingSafeEqual(bufA, bufB);
}
function generateRazorpaySignature(orderId, paymentId, secret) {
  return crypto3.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}
function verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret) {
  if (!signature || !webhookSecret) return false;
  const expected = crypto3.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return timingSafeEqualHex(expected, signature);
}
function resolveSafePath(baseDir, unsafeFilename) {
  const cleanName = path2.basename(unsafeFilename);
  if (!cleanName || cleanName === "." || cleanName === "..") return null;
  const resolvedBase = path2.resolve(baseDir);
  const resolvedTarget = path2.resolve(resolvedBase, cleanName);
  if (!resolvedTarget.startsWith(resolvedBase + path2.sep)) {
    return null;
  }
  return resolvedTarget;
}
function sanitizeString(value, maxLength = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}
function isValidSafeUrl(url) {
  if (!url) return false;
  if (url.startsWith("/")) {
    return !url.startsWith("//");
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function stripMongoOperators(obj) {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripMongoOperators(item));
  }
  if (obj && typeof obj === "object") {
    const out = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key.startsWith("$") || key.includes(".")) continue;
      out[key] = stripMongoOperators(value);
    }
    return out;
  }
  return obj;
}
function generateId(prefix = "id") {
  return `${prefix}_${crypto3.randomBytes(8).toString("hex")}`;
}

// backend/services/storeService.ts
var DATA_DIR = process.env.VERCEL ? path3.join(os2.tmpdir(), "fashionhub-data") : path3.resolve(process.cwd(), "backend/data");
var DB_FILE = path3.join(DATA_DIR, "fashionhub-db.json");
function createStarterCoupons() {
  const nextYear = /* @__PURE__ */ new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "cpn_welcome10",
      code: "WELCOME10",
      description: "10% off your first FashionHub order (up to \u20B9500).",
      discountType: "percentage",
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscount: 500,
      usageLimit: 500,
      perUserLimit: 1,
      usedCount: 0,
      active: true,
      expiresAt: nextYear.toISOString(),
      createdAt: now
    },
    {
      id: "cpn_save250",
      code: "SAVE250",
      description: "Flat \u20B9250 off on orders above \u20B91,999.",
      discountType: "fixed",
      discountValue: 250,
      minOrderAmount: 1999,
      maxDiscount: null,
      usageLimit: 300,
      perUserLimit: 2,
      usedCount: 0,
      active: true,
      expiresAt: nextYear.toISOString(),
      createdAt: now
    }
  ];
}
function createDefaultDb() {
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
    paymentEvents: []
  };
}
function mapPrismaUser(u) {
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
    createdAt: u.createdAt.toISOString()
  };
}
function mapPrismaProduct(p) {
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
    createdAt: p.createdAt.toISOString()
  };
}
function mapPrismaOrder(o) {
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
      selectedColor: item.selectedColor
    })),
    shippingAddress: o.shippingAddress,
    subtotal: o.subtotal,
    discountAmount: o.discountAmount,
    couponCode: o.couponCode,
    shippingFee: o.shippingFee,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    razorpayOrderId: o.razorpayOrderId,
    razorpayPaymentId: o.razorpayPayId,
    stockDeducted: o.stockDeducted,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString()
  };
}
function mapPrismaAddress(a) {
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
    updatedAt: a.updatedAt.toISOString()
  };
}
function mapPrismaCoupon(c) {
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
    createdAt: c.createdAt.toISOString()
  };
}
function mapPrismaReview(r) {
  return {
    id: r.id,
    userId: r.userId,
    userName: r.userName,
    productId: r.productId,
    orderId: r.orderId,
    rating: r.rating,
    comment: r.comment,
    verifiedPurchase: r.verifiedPurchase,
    createdAt: r.createdAt.toISOString()
  };
}
var StoreService = class {
  constructor() {
    this.writeChain = Promise.resolve();
    this.db = this.loadLocal();
  }
  loadLocal() {
    try {
      if (!fs2.existsSync(DATA_DIR)) {
        fs2.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs2.existsSync(DB_FILE)) {
        const raw = fs2.readFileSync(DB_FILE, "utf8");
        const parsed = JSON.parse(raw);
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : [...SEED_CATEGORIES],
          products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : [...SEED_PRODUCTS],
          carts: Array.isArray(parsed.carts) ? parsed.carts : [],
          wishlists: Array.isArray(parsed.wishlists) ? parsed.wishlists : [],
          addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
          orders: Array.isArray(parsed.orders) ? parsed.orders.map((o) => ({
            ...o,
            discountAmount: typeof o.discountAmount === "number" ? o.discountAmount : 0
          })) : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [...SEED_REVIEWS],
          coupons: Array.isArray(parsed.coupons) && parsed.coupons.length > 0 ? parsed.coupons : createStarterCoupons(),
          couponUsages: Array.isArray(parsed.couponUsages) ? parsed.couponUsages : [],
          newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
          paymentEvents: Array.isArray(parsed.paymentEvents) ? parsed.paymentEvents : []
        };
      }
    } catch (err) {
      console.warn("Could not read local store; initializing seed data.", err.message);
    }
    const fresh = createDefaultDb();
    this.persistSync(fresh);
    return fresh;
  }
  persistSync(snapshot) {
    try {
      if (!fs2.existsSync(DATA_DIR)) {
        fs2.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs2.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf8");
      fs2.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.warn("Could not persist local store snapshot:", err.message);
    }
  }
  persist() {
    const serialized = JSON.stringify(this.db, null, 2);
    this.writeChain = this.writeChain.then(async () => {
      if (!fs2.existsSync(DATA_DIR)) {
        fs2.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      await fs2.promises.writeFile(tmp, serialized, "utf8");
      await fs2.promises.rename(tmp, DB_FILE);
    }).catch((err) => {
      console.warn("Store write error:", err.message);
    });
  }
  toPublicUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      isBlocked: Boolean(user.isBlocked),
      createdAt: user.createdAt
    };
  }
  // ---- Users ----
  async findUserByEmail(email) {
    const normalized = email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const user = await prisma.user.findUnique({ where: { email: normalized } });
      return user ? mapPrismaUser(user) : void 0;
    }
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }
  async findUserById(id) {
    if (isPostgresConnected()) {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? mapPrismaUser(user) : void 0;
    }
    return this.db.users.find((u) => u.id === id);
  }
  async hasAdminUser() {
    if (isPostgresConnected()) {
      const count = await prisma.user.count({ where: { role: "admin" } });
      return count > 0;
    }
    return this.db.users.some((u) => u.role === "admin");
  }
  async listUsers() {
    if (isPostgresConnected()) {
      const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
      return users.map((u) => this.toPublicUser(mapPrismaUser(u)));
    }
    return this.db.users.map((u) => this.toPublicUser(u));
  }
  async createUser(input) {
    const email = input.email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const created = await prisma.user.create({
        data: {
          name: input.name,
          email,
          password: input.password,
          phone: input.phone || "",
          address: input.address || "",
          role: input.role,
          resetTokenHash: input.resetTokenHash ?? null,
          resetTokenExpiresAt: input.resetTokenExpiresAt ? new Date(input.resetTokenExpiresAt) : null
        }
      });
      return mapPrismaUser(created);
    }
    const record = {
      ...input,
      id: generateId("usr"),
      email,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.db.users.push(record);
    this.persist();
    return record;
  }
  async updateUser(id, patch) {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.user.update({
          where: { id },
          data: {
            ...patch.name !== void 0 ? { name: patch.name } : {},
            ...patch.email !== void 0 ? { email: patch.email.trim().toLowerCase() } : {},
            ...patch.password !== void 0 ? { password: patch.password } : {},
            ...patch.phone !== void 0 ? { phone: patch.phone } : {},
            ...patch.address !== void 0 ? { address: patch.address } : {},
            ...patch.role !== void 0 ? { role: patch.role } : {},
            ...patch.isBlocked !== void 0 ? { isBlocked: patch.isBlocked } : {},
            ...patch.resetTokenHash !== void 0 ? { resetTokenHash: patch.resetTokenHash } : {},
            ...patch.resetTokenExpiresAt !== void 0 ? {
              resetTokenExpiresAt: patch.resetTokenExpiresAt ? new Date(patch.resetTokenExpiresAt) : null
            } : {}
          }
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
  async deleteUser(id) {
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
  async findUserByResetTokenHash(tokenHash) {
    const now = /* @__PURE__ */ new Date();
    if (isPostgresConnected()) {
      const user = await prisma.user.findFirst({
        where: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: { gt: now }
        }
      });
      return user ? mapPrismaUser(user) : void 0;
    }
    return this.db.users.find(
      (u) => u.resetTokenHash === tokenHash && u.resetTokenExpiresAt && new Date(u.resetTokenExpiresAt).getTime() > now.getTime()
    );
  }
  // ---- Categories ----
  async listCategories() {
    if (isPostgresConnected()) {
      const rows = await prisma.category.findMany({ orderBy: { name: "asc" } });
      return rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image: c.image,
        icon: c.icon
      }));
    }
    return this.db.categories;
  }
  async createCategory(input) {
    const slug = input.slug.trim().toLowerCase();
    if (isPostgresConnected()) {
      const created = await prisma.category.create({
        data: {
          slug,
          name: input.name,
          description: input.description || "",
          image: input.image || "",
          icon: input.icon || "grid"
        }
      });
      return {
        id: created.id,
        slug: created.slug,
        name: created.name,
        description: created.description,
        image: created.image,
        icon: created.icon
      };
    }
    const record = { ...input, id: generateId("cat"), slug };
    this.db.categories.push(record);
    this.persist();
    return record;
  }
  async deleteCategory(id) {
    if (isPostgresConnected()) {
      const productCount = await prisma.product.count({ where: { categoryId: id } });
      if (productCount > 0) {
        return { ok: false, reason: "Cannot delete a category that still has products." };
      }
      try {
        await prisma.category.delete({ where: { id } });
        return { ok: true };
      } catch {
        return { ok: false, reason: "Category not found." };
      }
    }
    const cat = this.db.categories.find((c) => c.id === id);
    if (!cat) return { ok: false, reason: "Category not found." };
    if (this.db.products.some((p) => p.category === cat.slug)) {
      return { ok: false, reason: "Cannot delete a category that still has products." };
    }
    this.db.categories = this.db.categories.filter((c) => c.id !== id);
    this.persist();
    return { ok: true };
  }
  // ---- Products ----
  async listProducts() {
    if (isPostgresConnected()) {
      const rows = await prisma.product.findMany({
        include: { images: true },
        orderBy: { createdAt: "desc" }
      });
      return rows.map(mapPrismaProduct);
    }
    return this.db.products;
  }
  async getProductMap() {
    const products = await this.listProducts();
    return new Map(products.map((p) => [p.id, p]));
  }
  async findProductById(id) {
    if (isPostgresConnected()) {
      const row = await prisma.product.findUnique({
        where: { id },
        include: { images: true }
      });
      return row ? mapPrismaProduct(row) : void 0;
    }
    return this.db.products.find((p) => p.id === id);
  }
  async createProduct(input) {
    const slug = input.category.trim().toLowerCase();
    if (isPostgresConnected()) {
      let category = await prisma.category.findUnique({ where: { slug } });
      if (!category) {
        category = await prisma.category.create({
          data: {
            slug,
            name: slug.charAt(0).toUpperCase() + slug.slice(1),
            description: `${slug} collection`,
            image: input.images[0] || "",
            icon: "grid"
          }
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
            create: input.images.map((url, idx) => ({ url, sortOrder: idx }))
          }
        },
        include: { images: true }
      });
      return mapPrismaProduct(created);
    }
    const record = {
      ...input,
      id: generateId("prod"),
      category: slug,
      rating: 0,
      reviewCount: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.db.products.unshift(record);
    this.persist();
    return record;
  }
  async updateProduct(id, patch) {
    if (isPostgresConnected()) {
      try {
        let categoryUpdate = {};
        if (patch.category) {
          const slug = patch.category.trim().toLowerCase();
          let cat = await prisma.category.findUnique({ where: { slug } });
          if (!cat) {
            cat = await prisma.category.create({
              data: { slug, name: slug.charAt(0).toUpperCase() + slug.slice(1) }
            });
          }
          categoryUpdate = { categoryId: cat.id, categorySlug: cat.slug };
        }
        const updated = await prisma.product.update({
          where: { id },
          data: {
            ...patch.name !== void 0 ? { name: patch.name } : {},
            ...patch.description !== void 0 ? { description: patch.description } : {},
            ...patch.price !== void 0 ? { price: patch.price } : {},
            ...patch.discountPrice !== void 0 ? { discountPrice: patch.discountPrice } : {},
            ...patch.brand !== void 0 ? { brand: patch.brand } : {},
            ...patch.sizes !== void 0 ? { sizes: patch.sizes } : {},
            ...patch.colors !== void 0 ? { colors: patch.colors } : {},
            ...patch.stock !== void 0 ? { stock: patch.stock } : {},
            ...patch.featured !== void 0 ? { featured: patch.featured } : {},
            ...patch.trending !== void 0 ? { trending: patch.trending } : {},
            ...patch.newArrival !== void 0 ? { newArrival: patch.newArrival } : {},
            ...patch.bestSeller !== void 0 ? { bestSeller: patch.bestSeller } : {},
            ...categoryUpdate,
            ...patch.images !== void 0 ? {
              images: {
                deleteMany: {},
                create: patch.images.map((url, idx2) => ({ url, sortOrder: idx2 }))
              }
            } : {}
          },
          include: { images: true }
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
      ...patch.category ? { category: patch.category.trim().toLowerCase() } : {}
    };
    this.persist();
    return this.db.products[idx];
  }
  async deleteProduct(id) {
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
      products: w.products.filter((pid) => pid !== id)
    }));
    this.db.carts = this.db.carts.map((c) => ({
      ...c,
      products: c.products.filter((item) => item.productId !== id)
    }));
    this.persist();
    return true;
  }
  // ---- Cart ----
  async getOrCreateCart(userId) {
    if (isPostgresConnected()) {
      const existing = await prisma.cart.findUnique({
        where: { userId },
        include: { items: true }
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
            selectedColor: item.selectedColor
          })),
          updatedAt: existing.updatedAt.toISOString()
        };
      }
      const created = await prisma.cart.create({ data: { userId } });
      return {
        id: created.id,
        userId: created.userId,
        products: [],
        updatedAt: created.updatedAt.toISOString()
      };
    }
    let cart = this.db.carts.find((c) => c.userId === userId);
    if (!cart) {
      cart = {
        id: generateId("cart"),
        userId,
        products: [],
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      this.db.carts.push(cart);
      this.persist();
    }
    return cart;
  }
  async saveCart(cart) {
    cart.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        const dbCart = await tx.cart.upsert({
          where: { userId: cart.userId },
          create: { userId: cart.userId },
          update: {}
        });
        await tx.cartItem.deleteMany({ where: { cartId: dbCart.id } });
        if (cart.products.length > 0) {
          await tx.cartItem.createMany({
            data: cart.products.map((item) => ({
              cartId: dbCart.id,
              productId: item.productId,
              quantity: item.quantity,
              selectedSize: item.selectedSize,
              selectedColor: item.selectedColor
            }))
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
  async getOrCreateWishlist(userId) {
    if (isPostgresConnected()) {
      const rows = await prisma.wishlist.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" }
      });
      return {
        id: `wl_${userId}`,
        userId,
        products: rows.map((r) => r.productId),
        updatedAt: rows[0]?.createdAt.toISOString() || (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    let wl = this.db.wishlists.find((w) => w.userId === userId);
    if (!wl) {
      wl = {
        id: generateId("wl"),
        userId,
        products: [],
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      this.db.wishlists.push(wl);
      this.persist();
    }
    return wl;
  }
  async saveWishlist(wl) {
    wl.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        await tx.wishlist.deleteMany({ where: { userId: wl.userId } });
        if (wl.products.length > 0) {
          await tx.wishlist.createMany({
            data: [...new Set(wl.products)].map((productId) => ({
              userId: wl.userId,
              productId
            })),
            skipDuplicates: true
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
  async listAddressesByUser(userId) {
    if (isPostgresConnected()) {
      const rows = await prisma.address.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }]
      });
      return rows.map(mapPrismaAddress);
    }
    return this.db.addresses.filter((a) => a.userId === userId).sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }
  async createAddress(input) {
    if (isPostgresConnected()) {
      if (input.isDefault) {
        await prisma.address.updateMany({
          where: { userId: input.userId },
          data: { isDefault: false }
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
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      ...input,
      id: generateId("addr"),
      createdAt: now,
      updatedAt: now
    };
    this.db.addresses.unshift(record);
    this.persist();
    return record;
  }
  async updateAddress(userId, id, patch) {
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
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.persist();
    return this.db.addresses[idx];
  }
  async deleteAddress(userId, id) {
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
  async listOrders() {
    if (isPostgresConnected()) {
      const rows = await prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: "desc" }
      });
      return rows.map(mapPrismaOrder);
    }
    return [...this.db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
  async listOrdersByUser(userId) {
    if (isPostgresConnected()) {
      const rows = await prisma.order.findMany({
        where: { userId },
        include: { items: true },
        orderBy: { createdAt: "desc" }
      });
      return rows.map(mapPrismaOrder);
    }
    return this.db.orders.filter((o) => o.userId === userId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  async findOrderById(id) {
    if (isPostgresConnected()) {
      const row = await prisma.order.findUnique({ where: { id }, include: { items: true } });
      return row ? mapPrismaOrder(row) : void 0;
    }
    return this.db.orders.find((o) => o.id === id);
  }
  async findOrderByRazorpayOrderId(razorpayOrderId) {
    if (isPostgresConnected()) {
      const row = await prisma.order.findFirst({
        where: { razorpayOrderId },
        include: { items: true }
      });
      return row ? mapPrismaOrder(row) : void 0;
    }
    return this.db.orders.find((o) => o.razorpayOrderId === razorpayOrderId);
  }
  async createOrder(input) {
    const seq = 1001 + (isPostgresConnected() ? await prisma.order.count() : this.db.orders.length);
    const orderNumber = `FH-${seq}-${Math.floor(10 + Math.random() * 89)}`;
    if (isPostgresConnected()) {
      const created = await prisma.order.create({
        data: {
          orderNumber,
          userId: input.userId,
          shippingAddress: input.shippingAddress,
          subtotal: input.subtotal,
          discountAmount: input.discountAmount || 0,
          couponCode: input.couponCode || null,
          shippingFee: input.shippingFee,
          totalAmount: input.totalAmount,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          orderStatus: input.orderStatus,
          razorpayOrderId: input.razorpayOrderId || null,
          razorpayPayId: input.razorpayPaymentId || null,
          stockDeducted: input.stockDeducted,
          items: {
            create: input.products.map((item) => ({
              productId: item.productId,
              name: item.name,
              brand: item.brand,
              image: item.image,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              selectedSize: item.selectedSize,
              selectedColor: item.selectedColor
            }))
          }
        },
        include: { items: true }
      });
      return mapPrismaOrder(created);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      ...input,
      id: generateId("ord"),
      orderNumber,
      discountAmount: input.discountAmount || 0,
      createdAt: now,
      updatedAt: now
    };
    this.db.orders.unshift(record);
    this.persist();
    return record;
  }
  async updateOrder(id, patch) {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.order.update({
          where: { id },
          data: {
            ...patch.paymentStatus !== void 0 ? { paymentStatus: patch.paymentStatus } : {},
            ...patch.orderStatus !== void 0 ? { orderStatus: patch.orderStatus } : {},
            ...patch.razorpayOrderId !== void 0 ? { razorpayOrderId: patch.razorpayOrderId } : {},
            ...patch.razorpayPaymentId !== void 0 ? { razorpayPayId: patch.razorpayPaymentId } : {},
            ...patch.stockDeducted !== void 0 ? { stockDeducted: patch.stockDeducted } : {}
          },
          include: { items: true }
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
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.persist();
    return this.db.orders[idx];
  }
  async deductStockForOrder(order) {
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
            data: { stock: { decrement: item.quantity } }
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: { stockDeducted: true }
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
      const prod = this.db.products.find((p) => p.id === item.productId);
      prod.stock -= item.quantity;
    }
    order.stockDeducted = true;
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persist();
    return { ok: true };
  }
  async restoreStockForOrder(order) {
    if (!order.stockDeducted) return;
    if (isPostgresConnected()) {
      await prisma.$transaction(async (tx) => {
        for (const item of order.products) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } }
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: { stockDeducted: false }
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
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persist();
  }
  async hasUserPurchasedProduct(userId, productId) {
    if (isPostgresConnected()) {
      const order2 = await prisma.order.findFirst({
        where: {
          userId,
          orderStatus: { not: "cancelled" },
          items: { some: { productId } }
        },
        select: { id: true }
      });
      return order2?.id || null;
    }
    const order = this.db.orders.find(
      (o) => o.userId === userId && o.orderStatus !== "cancelled" && o.products.some((p) => p.productId === productId)
    );
    return order?.id || null;
  }
  // ---- Payments ----
  async recordPayment(input) {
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
          failureReason: input.failureReason || null
        }
      });
      return {
        ...input,
        id: created.id,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString()
      };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      ...input,
      id: generateId("payrec"),
      createdAt: now,
      updatedAt: now
    };
    this.db.payments.push(record);
    this.persist();
    return record;
  }
  async hasProcessedPaymentEvent(eventId) {
    if (isPostgresConnected()) {
      const row = await prisma.payment.findUnique({ where: { webhookEventId: eventId } });
      return Boolean(row);
    }
    return this.db.paymentEvents.some((e) => e.eventId === eventId);
  }
  async markPaymentEventProcessed(event) {
    if (isPostgresConnected()) {
      const order = await prisma.order.findUnique({ where: { id: event.orderId } });
      if (order) {
        await prisma.payment.upsert({
          where: { webhookEventId: event.eventId },
          update: { status: event.status === "payment.captured" ? "paid" : "failed" },
          create: {
            orderId: order.id,
            provider: "razorpay",
            method: order.paymentMethod,
            amount: order.totalAmount,
            currency: "INR",
            status: event.status === "payment.captured" ? "paid" : "failed",
            webhookEventId: event.eventId
          }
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
  async listReviewsByProduct(productId) {
    if (isPostgresConnected()) {
      const rows = await prisma.review.findMany({
        where: { productId },
        orderBy: { createdAt: "desc" }
      });
      return rows.map(mapPrismaReview);
    }
    return this.db.reviews.filter((r) => r.productId === productId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  async hasUserReviewedProduct(userId, productId) {
    if (isPostgresConnected()) {
      const existing = await prisma.review.findUnique({
        where: { userId_productId: { userId, productId } }
      });
      return Boolean(existing);
    }
    return this.db.reviews.some((r) => r.userId === userId && r.productId === productId);
  }
  async addReview(input) {
    if (isPostgresConnected()) {
      const created = await prisma.review.create({
        data: {
          userId: input.userId,
          userName: input.userName,
          productId: input.productId,
          orderId: input.orderId || null,
          rating: input.rating,
          comment: input.comment,
          verifiedPurchase: Boolean(input.verifiedPurchase)
        }
      });
      const all = await prisma.review.findMany({
        where: { productId: input.productId },
        select: { rating: true }
      });
      const avg = all.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, all.length);
      const product2 = await prisma.product.findUnique({ where: { id: input.productId } });
      await prisma.product.update({
        where: { id: input.productId },
        data: {
          rating: Math.round(avg * 10) / 10,
          reviewCount: Math.max((product2?.reviewCount || 0) + 1, all.length)
        }
      });
      return mapPrismaReview(created);
    }
    const record = {
      ...input,
      id: generateId("rev"),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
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
  async listCoupons() {
    if (isPostgresConnected()) {
      const rows = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
      return rows.map(mapPrismaCoupon);
    }
    return this.db.coupons;
  }
  async findCouponByCode(code) {
    const normalized = code.trim().toUpperCase();
    if (isPostgresConnected()) {
      const row = await prisma.coupon.findUnique({ where: { code: normalized } });
      return row ? mapPrismaCoupon(row) : void 0;
    }
    return this.db.coupons.find((c) => c.code.toUpperCase() === normalized);
  }
  async countCouponUsageByUser(couponId, userId) {
    if (isPostgresConnected()) {
      return prisma.couponUsage.count({ where: { couponId, userId } });
    }
    return this.db.couponUsages.filter((u) => u.couponId === couponId && u.userId === userId).length;
  }
  async createCoupon(input) {
    const code = input.code.trim().toUpperCase();
    if (isPostgresConnected()) {
      const created = await prisma.coupon.create({
        data: {
          code,
          description: input.description || "",
          discountType: input.discountType,
          discountValue: input.discountValue,
          minOrderAmount: input.minOrderAmount || 0,
          maxDiscount: input.maxDiscount ?? null,
          usageLimit: input.usageLimit ?? null,
          perUserLimit: input.perUserLimit || 1,
          active: input.active,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null
        }
      });
      return mapPrismaCoupon(created);
    }
    const record = {
      ...input,
      id: generateId("cpn"),
      code,
      usedCount: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.db.coupons.unshift(record);
    this.persist();
    return record;
  }
  async updateCoupon(id, patch) {
    if (isPostgresConnected()) {
      try {
        const updated = await prisma.coupon.update({
          where: { id },
          data: {
            ...patch.code !== void 0 ? { code: patch.code.trim().toUpperCase() } : {},
            ...patch.description !== void 0 ? { description: patch.description } : {},
            ...patch.discountType !== void 0 ? { discountType: patch.discountType } : {},
            ...patch.discountValue !== void 0 ? { discountValue: patch.discountValue } : {},
            ...patch.minOrderAmount !== void 0 ? { minOrderAmount: patch.minOrderAmount } : {},
            ...patch.maxDiscount !== void 0 ? { maxDiscount: patch.maxDiscount } : {},
            ...patch.usageLimit !== void 0 ? { usageLimit: patch.usageLimit } : {},
            ...patch.perUserLimit !== void 0 ? { perUserLimit: patch.perUserLimit } : {},
            ...patch.active !== void 0 ? { active: patch.active } : {},
            ...patch.expiresAt !== void 0 ? { expiresAt: patch.expiresAt ? new Date(patch.expiresAt) : null } : {}
          }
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
  async deleteCoupon(id) {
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
  async recordCouponUsage(input) {
    if (isPostgresConnected()) {
      await prisma.$transaction([
        prisma.couponUsage.create({ data: input }),
        prisma.coupon.update({
          where: { id: input.couponId },
          data: { usedCount: { increment: 1 } }
        })
      ]);
      return;
    }
    this.db.couponUsages.push({
      ...input,
      id: generateId("cu"),
      usedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    const coupon = this.db.coupons.find((c) => c.id === input.couponId);
    if (coupon) coupon.usedCount += 1;
    this.persist();
  }
  // ---- Newsletter ----
  async subscribeNewsletter(email) {
    const normalized = email.trim().toLowerCase();
    if (isPostgresConnected()) {
      const existing2 = await prisma.newsletterSubscriber.findUnique({
        where: { email: normalized }
      });
      if (existing2) {
        return {
          record: {
            id: existing2.id,
            email: existing2.email,
            createdAt: existing2.createdAt.toISOString()
          },
          alreadySubscribed: true
        };
      }
      const created = await prisma.newsletterSubscriber.create({ data: { email: normalized } });
      return {
        record: {
          id: created.id,
          email: created.email,
          createdAt: created.createdAt.toISOString()
        },
        alreadySubscribed: false
      };
    }
    const existing = this.db.newsletter.find((n) => n.email === normalized);
    if (existing) {
      return { record: existing, alreadySubscribed: true };
    }
    const record = {
      id: generateId("nl"),
      email: normalized,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.db.newsletter.push(record);
    this.persist();
    return { record, alreadySubscribed: false };
  }
};
var storeService = new StoreService();

// backend/controllers/addressController.ts
async function listAddresses(req, res) {
  const addresses = await storeService.listAddressesByUser(req.user.id);
  sendSuccess(res, 200, "Addresses loaded.", addresses);
}
async function createAddress(req, res) {
  const address = await storeService.createAddress({
    userId: req.user.id,
    label: sanitizeString(req.body.label, 40) || "Home",
    fullName: sanitizeString(req.body.fullName, 100),
    phone: sanitizeString(req.body.phone, 24),
    street: sanitizeString(req.body.street, 200),
    city: sanitizeString(req.body.city, 80),
    state: sanitizeString(req.body.state, 80),
    postalCode: sanitizeString(req.body.postalCode, 16),
    country: sanitizeString(req.body.country, 60) || "India",
    isDefault: Boolean(req.body.isDefault)
  });
  sendSuccess(res, 201, "Address saved successfully.", address);
}
async function updateAddress(req, res) {
  const patch = {};
  if (req.body.label !== void 0) patch.label = sanitizeString(req.body.label, 40) || "Home";
  if (req.body.fullName !== void 0) patch.fullName = sanitizeString(req.body.fullName, 100);
  if (req.body.phone !== void 0) patch.phone = sanitizeString(req.body.phone, 24);
  if (req.body.street !== void 0) patch.street = sanitizeString(req.body.street, 200);
  if (req.body.city !== void 0) patch.city = sanitizeString(req.body.city, 80);
  if (req.body.state !== void 0) patch.state = sanitizeString(req.body.state, 80);
  if (req.body.postalCode !== void 0) patch.postalCode = sanitizeString(req.body.postalCode, 16);
  if (req.body.country !== void 0) patch.country = sanitizeString(req.body.country, 60) || "India";
  if (req.body.isDefault !== void 0) patch.isDefault = Boolean(req.body.isDefault);
  const updated = await storeService.updateAddress(req.user.id, req.params.id, patch);
  if (!updated) {
    sendError(res, 404, "Address not found.");
    return;
  }
  sendSuccess(res, 200, "Address updated successfully.", updated);
}
async function deleteAddress(req, res) {
  const deleted = await storeService.deleteAddress(req.user.id, req.params.id);
  if (!deleted) {
    sendError(res, 404, "Address not found.");
    return;
  }
  sendSuccess(res, 200, "Address removed.");
}

// backend/middleware/auth.ts
import jwt from "jsonwebtoken";
function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}
function setAuthCookie(res, token) {
  const isProd = env.nodeEnv === "production";
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1e3,
    path: "/"
  });
}
function clearAuthCookie(res) {
  const isProd = env.nodeEnv === "production";
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/"
  });
}
async function verifyToken(req, res, next) {
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const cookieToken = req.cookies?.[env.cookieName] || "";
  const token = bearerToken || cookieToken;
  if (!token) {
    sendError(res, 401, "Authentication required. Please sign in.");
    return;
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await storeService.findUserById(decoded.sub);
    if (!user) {
      sendError(res, 401, "Account associated with this session no longer exists.");
      return;
    }
    if (user.isBlocked && user.role !== "admin") {
      sendError(res, 403, "Your account has been suspended. Please contact customer support.");
      return;
    }
    req.user = storeService.toPublicUser(user);
    next();
  } catch {
    sendError(res, 401, "Session expired or invalid token. Please sign in again.");
  }
}
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      sendError(res, 401, "Authentication required.");
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      sendError(res, 403, "You do not have permission to perform this action.");
      return;
    }
    if (allowedRoles.includes("admin") && env.adminEmail && req.user.email.toLowerCase() !== env.adminEmail) {
      sendError(res, 403, "Admin access is restricted to the authorized owner email only.");
      return;
    }
    next();
  };
}

// backend/middleware/validate.ts
import { validationResult } from "express-validator";
function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((e) => ({
      field: "path" in e ? String(e.path) : void 0,
      message: String(e.msg)
    }));
    sendError(res, 400, errors[0]?.message || "Validation failed.", errors);
    return;
  }
  next();
}

// backend/routes/addressRoutes.ts
var router = Router();
router.use(verifyToken);
router.get("/", listAddresses);
router.post(
  "/",
  [
    body("fullName").trim().isLength({ min: 2, max: 100 }).withMessage("Full name is required."),
    body("phone").trim().isLength({ min: 7, max: 24 }).withMessage("Valid phone number is required."),
    body("street").trim().isLength({ min: 4, max: 200 }).withMessage("Street address is required."),
    body("city").trim().isLength({ min: 2, max: 80 }).withMessage("City is required."),
    body("state").trim().isLength({ min: 2, max: 80 }).withMessage("State is required."),
    body("postalCode").trim().isLength({ min: 4, max: 16 }).withMessage("Postal code is required."),
    body("country").optional().trim().isLength({ max: 60 }),
    body("label").optional().trim().isLength({ max: 40 }),
    body("isDefault").optional().isBoolean()
  ],
  validateRequest,
  createAddress
);
router.put(
  "/:id",
  [
    body("fullName").optional().trim().isLength({ min: 2, max: 100 }),
    body("phone").optional().trim().isLength({ min: 7, max: 24 }),
    body("street").optional().trim().isLength({ min: 4, max: 200 }),
    body("city").optional().trim().isLength({ min: 2, max: 80 }),
    body("state").optional().trim().isLength({ min: 2, max: 80 }),
    body("postalCode").optional().trim().isLength({ min: 4, max: 16 }),
    body("country").optional().trim().isLength({ max: 60 }),
    body("label").optional().trim().isLength({ max: 40 }),
    body("isDefault").optional().isBoolean()
  ],
  validateRequest,
  updateAddress
);
router.delete("/:id", deleteAddress);
var addressRoutes_default = router;

// backend/routes/adminRoutes.ts
import { Router as Router2 } from "express";
import { body as body2 } from "express-validator";

// backend/utils/pricing.ts
var FREE_SHIPPING_THRESHOLD = 999;
var STANDARD_SHIPPING_FEE = 99;
function getEffectivePrice(product) {
  if (typeof product.discountPrice === "number" && product.discountPrice > 0 && product.discountPrice < product.price) {
    return product.discountPrice;
  }
  return product.price;
}
function calculateShippingFee(subtotal) {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}
function calculateCartTotals(cartItems, productLookup) {
  const items = [];
  let subtotal = 0;
  let itemCount = 0;
  for (const item of cartItems) {
    const product = productLookup.get(item.productId);
    if (!product) continue;
    const unitPrice = getEffectivePrice(product);
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const lineTotal = unitPrice * quantity;
    subtotal += lineTotal;
    itemCount += quantity;
    items.push({
      productId: product.id,
      name: product.name,
      brand: product.brand,
      image: product.images[0] || "",
      unitPrice,
      originalPrice: product.price,
      quantity,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
      lineTotal,
      stock: product.stock
    });
  }
  const shippingFee = calculateShippingFee(subtotal);
  const totalAmount = subtotal + shippingFee;
  const amountToFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  return {
    items,
    itemCount,
    subtotal,
    shippingFee,
    totalAmount,
    amountToFreeShipping
  };
}
function calculateCouponDiscount(subtotal, coupon) {
  if (subtotal <= 0 || coupon.discountValue <= 0) return 0;
  let discount = coupon.discountType === "percentage" ? subtotal * coupon.discountValue / 100 : coupon.discountValue;
  if (coupon.discountType === "percentage" && typeof coupon.maxDiscount === "number" && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  return Math.min(subtotal, Math.round(discount));
}

// backend/controllers/couponController.ts
async function validateCouponForCart(codeRaw, userId, subtotal) {
  const code = sanitizeString(codeRaw, 40).toUpperCase();
  if (!code) return { ok: false, message: "Please enter a coupon code." };
  const coupon = await storeService.findCouponByCode(code);
  if (!coupon || !coupon.active) {
    return { ok: false, message: "Coupon code is invalid or inactive." };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    return { ok: false, message: "This coupon has expired." };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      ok: false,
      message: `Minimum order of \u20B9${Math.round(coupon.minOrderAmount)} required for ${coupon.code}.`
    };
  }
  if (typeof coupon.usageLimit === "number" && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, message: "This coupon has reached its maximum usage limit." };
  }
  const userUses = await storeService.countCouponUsageByUser(coupon.id, userId);
  if (userUses >= coupon.perUserLimit) {
    return { ok: false, message: "You have already used this coupon the maximum number of times." };
  }
  const discountAmount = calculateCouponDiscount(subtotal, coupon);
  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    description: coupon.description
  };
}
async function listActiveCoupons(_req, res) {
  const now = Date.now();
  const coupons = (await storeService.listCoupons()).filter(
    (c) => c.active && (!c.expiresAt || new Date(c.expiresAt).getTime() > now)
  );
  sendSuccess(res, 200, "Active coupons loaded.", coupons);
}
async function applyCoupon(req, res) {
  const code = sanitizeString(req.body.code, 40).toUpperCase();
  const [cart, productMap] = await Promise.all([
    storeService.getOrCreateCart(req.user.id),
    storeService.getProductMap()
  ]);
  const totals = calculateCartTotals(cart.products, productMap);
  const result = await validateCouponForCart(code, req.user.id, totals.subtotal);
  if (!result.ok) {
    sendError(res, 400, result.message);
    return;
  }
  const finalTotal = Math.max(0, totals.subtotal - result.discountAmount + totals.shippingFee);
  sendSuccess(res, 200, `Coupon ${result.code} applied!`, {
    code: result.code,
    description: result.description,
    discountAmount: result.discountAmount,
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    finalTotal
  });
}
async function adminListCoupons(_req, res) {
  sendSuccess(res, 200, "Coupons loaded.", await storeService.listCoupons());
}
async function adminCreateCoupon(req, res) {
  const code = sanitizeString(req.body.code, 40).toUpperCase();
  if (await storeService.findCouponByCode(code)) {
    sendError(res, 409, `Coupon code "${code}" already exists.`);
    return;
  }
  const discountType = req.body.discountType === "fixed" ? "fixed" : "percentage";
  const discountValue = Number(req.body.discountValue);
  if (discountType === "percentage" && (discountValue <= 0 || discountValue > 90)) {
    sendError(res, 400, "Percentage discount must be between 1 and 90.");
    return;
  }
  const coupon = await storeService.createCoupon({
    code,
    description: sanitizeString(req.body.description, 200),
    discountType,
    discountValue,
    minOrderAmount: Math.max(0, Number(req.body.minOrderAmount) || 0),
    maxDiscount: req.body.maxDiscount !== void 0 && req.body.maxDiscount !== "" && req.body.maxDiscount !== null ? Number(req.body.maxDiscount) : null,
    usageLimit: req.body.usageLimit !== void 0 && req.body.usageLimit !== "" && req.body.usageLimit !== null ? Math.max(1, Math.floor(Number(req.body.usageLimit))) : null,
    perUserLimit: Math.max(1, Math.floor(Number(req.body.perUserLimit) || 1)),
    active: req.body.active !== false && req.body.active !== "false",
    expiresAt: req.body.expiresAt ? new Date(String(req.body.expiresAt)).toISOString() : null
  });
  sendSuccess(res, 201, "Coupon created successfully.", coupon);
}
async function adminToggleCoupon(req, res) {
  const updated = await storeService.updateCoupon(req.params.id, {
    active: Boolean(req.body.active)
  });
  if (!updated) {
    sendError(res, 404, "Coupon not found.");
    return;
  }
  sendSuccess(res, 200, "Coupon updated.", updated);
}
async function adminDeleteCoupon(req, res) {
  const deleted = await storeService.deleteCoupon(req.params.id);
  if (!deleted) {
    sendError(res, 404, "Coupon not found.");
    return;
  }
  sendSuccess(res, 200, "Coupon deleted.");
}

// backend/controllers/orderController.ts
var ALLOWED_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned"
];
async function createOrder(req, res) {
  const userId = req.user.id;
  const cart = await storeService.getOrCreateCart(userId);
  if (cart.products.length === 0) {
    sendError(res, 400, "Your cart is empty. Add products before placing an order.");
    return;
  }
  const shippingAddress = {
    fullName: sanitizeString(req.body.shippingAddress?.fullName, 100),
    phone: sanitizeString(req.body.shippingAddress?.phone, 24),
    street: sanitizeString(req.body.shippingAddress?.street, 200),
    city: sanitizeString(req.body.shippingAddress?.city, 80),
    state: sanitizeString(req.body.shippingAddress?.state, 80),
    postalCode: sanitizeString(req.body.shippingAddress?.postalCode, 16),
    country: sanitizeString(req.body.shippingAddress?.country, 60) || "India"
  };
  const paymentMethod = req.body.paymentMethod === "cod" ? "cod" : "razorpay";
  const couponCodeRaw = sanitizeString(req.body.couponCode, 40);
  const productMap = await storeService.getProductMap();
  const calculated = calculateCartTotals(cart.products, productMap);
  if (calculated.items.length === 0) {
    sendError(res, 400, "No valid products found in cart.");
    return;
  }
  for (const line of calculated.items) {
    if (line.quantity > line.stock) {
      sendError(res, 400, `Insufficient stock for "${line.name}". Available: ${line.stock}.`);
      return;
    }
  }
  let discountAmount = 0;
  let appliedCouponId = null;
  let appliedCouponCode = null;
  if (couponCodeRaw) {
    const couponCheck = await validateCouponForCart(couponCodeRaw, userId, calculated.subtotal);
    if (!couponCheck.ok) {
      sendError(res, 400, couponCheck.message);
      return;
    }
    discountAmount = couponCheck.discountAmount;
    appliedCouponId = couponCheck.couponId;
    appliedCouponCode = couponCheck.code;
  }
  const discountedSubtotal = Math.max(0, calculated.subtotal - discountAmount);
  const shippingFee = calculateShippingFee(calculated.subtotal);
  const totalAmount = discountedSubtotal + shippingFee;
  const order = await storeService.createOrder({
    userId,
    products: calculated.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      brand: i.brand,
      image: i.image,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      selectedSize: i.selectedSize,
      selectedColor: i.selectedColor
    })),
    shippingAddress,
    subtotal: calculated.subtotal,
    discountAmount,
    couponCode: appliedCouponCode,
    shippingFee,
    totalAmount,
    paymentMethod,
    paymentStatus: "pending",
    orderStatus: paymentMethod === "cod" ? "confirmed" : "pending",
    razorpayOrderId: null,
    razorpayPaymentId: null,
    stockDeducted: false
  });
  if (appliedCouponId && appliedCouponCode && discountAmount > 0) {
    await storeService.recordCouponUsage({
      couponId: appliedCouponId,
      userId,
      orderId: order.id,
      discountAmount
    });
  }
  if (paymentMethod === "cod") {
    const stockResult = await storeService.deductStockForOrder(order);
    if (!stockResult.ok) {
      await storeService.updateOrder(order.id, { orderStatus: "cancelled" });
      sendError(res, 409, `Insufficient stock for "${stockResult.missingItem}".`);
      return;
    }
    await storeService.recordPayment({
      orderId: order.id,
      provider: "cod",
      method: "cod",
      amount: order.totalAmount,
      currency: "INR",
      status: "pending"
    });
    cart.products = [];
    await storeService.saveCart(cart);
  }
  sendSuccess(res, 201, "Order created successfully.", order);
}
async function getMyOrders(req, res) {
  const orders = await storeService.listOrdersByUser(req.user.id);
  sendSuccess(res, 200, "Orders loaded.", orders);
}
async function getOrderById(req, res) {
  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if (req.user.role !== "admin" && order.userId !== req.user.id) {
    sendError(res, 403, "You do not have access to this order.");
    return;
  }
  sendSuccess(res, 200, "Order retrieved.", order);
}
async function listAllOrders(_req, res) {
  const orders = await storeService.listOrders();
  sendSuccess(res, 200, "All orders retrieved.", orders);
}
async function updateOrderStatus(req, res) {
  const status = sanitizeString(req.body.status || req.body.orderStatus, 30);
  if (!ALLOWED_STATUSES.includes(status)) {
    sendError(res, 400, `Invalid order status. Allowed values: ${ALLOWED_STATUSES.join(", ")}.`);
    return;
  }
  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if ((status === "cancelled" || status === "returned") && order.orderStatus !== "cancelled" && order.orderStatus !== "returned") {
    await storeService.restoreStockForOrder(order);
  }
  const updated = await storeService.updateOrder(order.id, {
    orderStatus: status,
    ...status === "delivered" && order.paymentMethod === "cod" ? { paymentStatus: "paid" } : {},
    ...status === "returned" && order.paymentStatus === "paid" ? { paymentStatus: "refunded" } : {}
  });
  sendSuccess(res, 200, "Order status updated.", updated);
}
async function cancelOrder(req, res) {
  const order = await storeService.findOrderById(req.params.id);
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if (req.user.role !== "admin" && order.userId !== req.user.id) {
    sendError(res, 403, "You cannot cancel another customer\u2019s order.");
    return;
  }
  if (order.orderStatus === "shipped" || order.orderStatus === "out_for_delivery" || order.orderStatus === "delivered") {
    sendError(
      res,
      400,
      "Orders that have already shipped, are out for delivery, or have been delivered cannot be cancelled."
    );
    return;
  }
  if (order.orderStatus === "cancelled") {
    sendSuccess(res, 200, "Order is already cancelled.", order);
    return;
  }
  await storeService.restoreStockForOrder(order);
  const updated = await storeService.updateOrder(order.id, {
    orderStatus: "cancelled",
    ...order.paymentStatus === "paid" ? { paymentStatus: "refunded" } : {}
  });
  sendSuccess(res, 200, "Order cancelled and inventory restored.", updated);
}

// backend/controllers/adminController.ts
function csvCell(value) {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}
async function getDashboardStats(_req, res) {
  const [orders, products, users, coupons] = await Promise.all([
    storeService.listOrders(),
    storeService.listProducts(),
    storeService.listUsers(),
    storeService.listCoupons()
  ]);
  const nonCancelled = orders.filter(
    (o) => o.orderStatus !== "cancelled" && o.orderStatus !== "returned"
  );
  const paidOrders = orders.filter((o) => o.paymentStatus === "paid");
  const pendingOrders = orders.filter(
    (o) => o.orderStatus === "pending" || o.orderStatus === "confirmed" || o.orderStatus === "processing"
  ).length;
  const deliveredOrders = orders.filter((o) => o.orderStatus === "delivered").length;
  const cancelledOrders = orders.filter((o) => o.orderStatus === "cancelled").length;
  const returnedOrders = orders.filter((o) => o.orderStatus === "returned").length;
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalSales = nonCancelled.reduce(
    (sum, o) => sum + o.products.reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );
  const now = /* @__PURE__ */ new Date();
  const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1e3;
  const newCustomers30d = users.filter(
    (u) => u.role === "customer" && new Date(u.createdAt).getTime() >= thirtyDaysAgo
  ).length;
  const dailyMap = /* @__PURE__ */ new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    dailyMap.set(key, { label, revenue: 0, orders: 0 });
  }
  for (const order of nonCancelled) {
    const key = new Date(order.createdAt).toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (order.paymentStatus === "paid" || order.orderStatus === "delivered") {
        bucket.revenue += order.totalAmount;
      }
    }
  }
  const weeklySales = [];
  for (let w = 3; w >= 0; w -= 1) {
    const end = now.getTime() - w * 7 * 24 * 60 * 60 * 1e3;
    const start = end - 7 * 24 * 60 * 60 * 1e3;
    const matching = nonCancelled.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= start && ts < end + 1e3;
    });
    weeklySales.push({
      label: w === 0 ? "This wk" : `${w}w ago`,
      orders: matching.length,
      revenue: matching.filter((o) => o.paymentStatus === "paid" || o.orderStatus === "delivered").reduce((sum, o) => sum + o.totalAmount, 0)
    });
  }
  const monthlyMap = /* @__PURE__ */ new Map();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short" });
    monthlyMap.set(key, { label, revenue: 0, orders: 0 });
  }
  for (const order of nonCancelled) {
    const d = new Date(order.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyMap.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (order.paymentStatus === "paid" || order.orderStatus === "delivered") {
        bucket.revenue += order.totalAmount;
      }
    }
  }
  const productMap = new Map(products.map((p) => [p.id, p]));
  const salesAgg = /* @__PURE__ */ new Map();
  for (const order of nonCancelled) {
    for (const item of order.products) {
      const cur = salesAgg.get(item.productId) || { unitsSold: 0, revenue: 0 };
      cur.unitsSold += item.quantity;
      cur.revenue += item.unitPrice * item.quantity;
      salesAgg.set(item.productId, cur);
    }
  }
  const topProducts = Array.from(salesAgg.entries()).map(([productId, agg]) => {
    const p = productMap.get(productId);
    return {
      productId,
      name: p?.name || "Product",
      category: p?.category || "other",
      image: p?.images[0] || "",
      unitsSold: agg.unitsSold,
      revenue: agg.revenue,
      stock: p?.stock ?? 0
    };
  }).sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue).slice(0, 6);
  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 10);
  const outOfStockProducts = products.filter((p) => p.stock <= 0);
  const notifications = [];
  for (const p of outOfStockProducts.slice(0, 3)) {
    notifications.push({
      id: `oos_${p.id}`,
      type: "out_of_stock",
      title: `Out of stock: ${p.name}`,
      detail: `Restock needed in ${p.category} category.`,
      createdAt: p.createdAt
    });
  }
  for (const p of lowStockProducts.slice(0, 4)) {
    notifications.push({
      id: `low_${p.id}`,
      type: "low_stock",
      title: `Low stock: ${p.name}`,
      detail: `Only ${p.stock} unit(s) remaining.`,
      createdAt: p.createdAt
    });
  }
  for (const o of orders.filter((ord) => ord.orderStatus === "pending").slice(0, 4)) {
    notifications.push({
      id: `ord_${o.id}`,
      type: "pending_order",
      title: `Pending order ${o.orderNumber}`,
      detail: `${o.shippingAddress.fullName} \xB7 \u20B9${Math.round(o.totalAmount).toLocaleString("en-IN")}`,
      createdAt: o.createdAt
    });
  }
  sendSuccess(res, 200, "Admin dashboard stats loaded.", {
    totalSales,
    totalRevenue,
    totalProducts: products.length,
    totalUsers: users.length,
    totalOrders: orders.length,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    returnedOrders,
    activeCoupons: coupons.filter((c) => c.active).length,
    lowStockCount: lowStockProducts.length,
    outOfStockCount: outOfStockProducts.length,
    newCustomers30d,
    dailySales: Array.from(dailyMap.values()),
    weeklySales,
    monthlyRevenue: Array.from(monthlyMap.values()),
    topProducts,
    notifications,
    recentOrders: orders.slice(0, 8)
  });
}
async function getAdminUsers(_req, res) {
  const [users, orders] = await Promise.all([storeService.listUsers(), storeService.listOrders()]);
  const enriched = users.map((u) => {
    const userOrders = orders.filter((o) => o.userId === u.id);
    const totalSpent = userOrders.filter((o) => o.orderStatus !== "cancelled" && o.orderStatus !== "returned").reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      ...u,
      orderCount: userOrders.length,
      totalSpent,
      lastOrderAt: userOrders[0]?.createdAt || null
    };
  });
  sendSuccess(res, 200, "Customers loaded.", enriched);
}
async function getCustomerOrders(req, res) {
  const user = await storeService.findUserById(req.params.id);
  if (!user) {
    sendError(res, 404, "Customer not found.");
    return;
  }
  const orders = await storeService.listOrdersByUser(user.id);
  sendSuccess(res, 200, "Customer orders loaded.", {
    customer: storeService.toPublicUser(user),
    orders
  });
}
async function toggleCustomerBlocked(req, res) {
  const targetId = req.params.id;
  if (req.user && req.user.id === targetId) {
    sendError(res, 400, "You cannot block your own administrator account.");
    return;
  }
  const target = await storeService.findUserById(targetId);
  if (!target) {
    sendError(res, 404, "Customer not found.");
    return;
  }
  if (target.role === "admin") {
    sendError(res, 400, "Administrator accounts cannot be blocked from customer management.");
    return;
  }
  const isBlocked = Boolean(req.body.isBlocked);
  const updated = await storeService.updateUser(targetId, { isBlocked });
  if (!updated) {
    sendError(res, 404, "Customer not found.");
    return;
  }
  sendSuccess(
    res,
    200,
    isBlocked ? "Customer account suspended." : "Customer account reactivated.",
    storeService.toPublicUser(updated)
  );
}
async function updateProductStock(req, res) {
  const stock = Math.max(0, Math.floor(Number(req.body.stock)));
  if (Number.isNaN(stock)) {
    sendError(res, 400, "Valid stock quantity is required.");
    return;
  }
  const updated = await storeService.updateProduct(req.params.id, { stock });
  if (!updated) {
    sendError(res, 404, "Product not found.");
    return;
  }
  sendSuccess(res, 200, "Stock quantity updated.", updated);
}
async function exportReportCsv(req, res) {
  const type = String(req.params.type || "orders").toLowerCase();
  if (type === "inventory") {
    const products = await storeService.listProducts();
    const lines2 = [
      ["Product ID", "Name", "Category", "Brand", "Price (INR)", "Discount Price", "Stock", "Status", "Rating"].map(csvCell).join(","),
      ...products.map(
        (p) => [
          p.id,
          p.name,
          p.category,
          p.brand,
          p.price,
          p.discountPrice ?? "",
          p.stock,
          p.stock <= 0 ? "Out of Stock" : p.stock <= 10 ? "Low Stock" : "In Stock",
          p.rating
        ].map(csvCell).join(",")
      )
    ];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="fashionhub-inventory-report.csv"');
    res.send(lines2.join("\n"));
    return;
  }
  if (type === "customers") {
    const [users, orders2] = await Promise.all([storeService.listUsers(), storeService.listOrders()]);
    const lines2 = [
      ["User ID", "Name", "Email", "Phone", "Role", "Status", "Orders", "Total Spent (INR)", "Joined"].map(csvCell).join(","),
      ...users.map((u) => {
        const userOrders = orders2.filter((o) => o.userId === u.id);
        const spent = userOrders.filter((o) => o.orderStatus !== "cancelled" && o.orderStatus !== "returned").reduce((sum, o) => sum + o.totalAmount, 0);
        return [
          u.id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.isBlocked ? "Blocked" : "Active",
          userOrders.length,
          spent,
          u.createdAt
        ].map(csvCell).join(",");
      })
    ];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="fashionhub-customers-report.csv"');
    res.send(lines2.join("\n"));
    return;
  }
  const orders = await storeService.listOrders();
  const lines = [
    ["Order Number", "Customer", "City", "Items", "Subtotal", "Discount", "Coupon", "Shipping", "Total (INR)", "Payment Method", "Payment Status", "Order Status", "Date"].map(csvCell).join(","),
    ...orders.map(
      (o) => [
        o.orderNumber,
        o.shippingAddress.fullName,
        o.shippingAddress.city,
        o.products.reduce((s, i) => s + i.quantity, 0),
        o.subtotal,
        o.discountAmount || 0,
        o.couponCode || "",
        o.shippingFee,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.createdAt
      ].map(csvCell).join(",")
    )
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="fashionhub-orders-report.csv"');
  res.send(lines.join("\n"));
}
async function getAdminOrders(_req, res) {
  sendSuccess(res, 200, "Orders loaded.", await storeService.listOrders());
}
async function getAdminProducts(_req, res) {
  sendSuccess(res, 200, "Products loaded.", await storeService.listProducts());
}
async function deleteAdminUser(req, res) {
  const targetId = req.params.id;
  if (req.user && req.user.id === targetId) {
    sendError(res, 400, "Administrators cannot delete their own active account.");
    return;
  }
  const deleted = await storeService.deleteUser(targetId);
  if (!deleted) {
    sendError(res, 404, "User not found.");
    return;
  }
  sendSuccess(res, 200, "User removed successfully.");
}

// backend/routes/adminRoutes.ts
var router2 = Router2();
router2.use(verifyToken, requireRole("admin"));
router2.get("/dashboard", getDashboardStats);
router2.get("/users", getAdminUsers);
router2.get("/customers", getAdminUsers);
router2.get("/customers/:id/orders", getCustomerOrders);
router2.patch(
  "/customers/:id/status",
  [body2("isBlocked").isBoolean()],
  validateRequest,
  toggleCustomerBlocked
);
router2.get("/orders", getAdminOrders);
router2.get("/products", getAdminProducts);
router2.patch(
  "/products/:id/stock",
  [body2("stock").isInt({ min: 0 }).withMessage("Stock must be 0 or greater.")],
  validateRequest,
  updateProductStock
);
router2.put("/orders/:id/status", updateOrderStatus);
router2.delete("/users/:id", deleteAdminUser);
router2.get("/reports/:type", exportReportCsv);
var adminRoutes_default = router2;

// backend/routes/authRoutes.ts
import { Router as Router3 } from "express";
import { body as body3 } from "express-validator";

// backend/controllers/authController.ts
import crypto4 from "crypto";
import bcrypt from "bcryptjs";
function isDuplicateKeyError(err) {
  if (!err || typeof err !== "object") return false;
  const code = err.code;
  return code === 11e3 || code === "P2002";
}
async function register(req, res) {
  try {
    const name = sanitizeString(req.body.name, 100);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || "");
    const phone = sanitizeString(req.body.phone, 24);
    const address = sanitizeString(req.body.address, 300);
    if (await storeService.findUserByEmail(email)) {
      sendError(res, 409, "An account with this email already exists. Try signing in instead.");
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await storeService.createUser({
      name,
      email,
      password: passwordHash,
      phone,
      address,
      role: "customer"
    });
    const publicUser = storeService.toPublicUser(user);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 201, "Account created successfully.", { user: publicUser, token });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      sendError(res, 409, "An account with this email already exists. Try signing in instead.");
      return;
    }
    sendError(res, 500, "Could not create account. Please try again.");
  }
}
async function login(req, res) {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || "");
    if (env.adminPasscode && email === env.adminEmail) {
      const passcodeMatches = Buffer.byteLength(password) === Buffer.byteLength(env.adminPasscode) && crypto4.timingSafeEqual(Buffer.from(password), Buffer.from(env.adminPasscode));
      if (passcodeMatches) {
        const targetEmail = env.adminEmail;
        let adminUser = await storeService.findUserByEmail(targetEmail);
        if (!adminUser) {
          const hash = await bcrypt.hash(env.adminPasscode, 10);
          adminUser = await storeService.createUser({
            name: "Store Administrator",
            email: targetEmail,
            password: hash,
            phone: "",
            address: "",
            role: "admin"
          });
        } else if (adminUser.role !== "admin") {
          adminUser = await storeService.updateUser(adminUser.id, { role: "admin" }) || adminUser;
        }
        const publicUser2 = storeService.toPublicUser(adminUser);
        const token2 = signAuthToken(publicUser2);
        setAuthCookie(res, token2);
        sendSuccess(res, 200, "Signed in successfully.", { user: publicUser2, token: token2 });
        return;
      }
    }
    const user = await storeService.findUserByEmail(email);
    if (!user) {
      sendError(res, 401, "Invalid email or password.");
      return;
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      sendError(res, 401, "Invalid email or password.");
      return;
    }
    if (user.isBlocked && user.role !== "admin") {
      sendError(res, 403, "Your account has been suspended by the store administrator.");
      return;
    }
    if (env.adminEmail && user.email.toLowerCase() === env.adminEmail && user.role !== "admin") {
      const promoted = await storeService.updateUser(user.id, { role: "admin" });
      if (promoted) user.role = promoted.role;
    } else if (env.adminEmail && user.email.toLowerCase() !== env.adminEmail && user.role === "admin") {
      const demoted = await storeService.updateUser(user.id, { role: "customer" });
      if (demoted) user.role = demoted.role;
    }
    const publicUser = storeService.toPublicUser(user);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 200, "Signed in successfully.", { user: publicUser, token });
  } catch {
    sendError(res, 500, "Unable to sign in right now. Please try again.");
  }
}
function logout(_req, res) {
  clearAuthCookie(res);
  sendSuccess(res, 200, "Signed out successfully.");
}
function getProfile(req, res) {
  if (!req.user) {
    sendError(res, 401, "Authentication required.");
    return;
  }
  sendSuccess(res, 200, "Profile loaded.", { user: req.user });
}
async function updateProfile(req, res) {
  if (!req.user) {
    sendError(res, 401, "Authentication required.");
    return;
  }
  try {
    const name = req.body.name !== void 0 ? sanitizeString(req.body.name, 100) : req.user.name;
    const phone = req.body.phone !== void 0 ? sanitizeString(req.body.phone, 24) : req.user.phone;
    const address = req.body.address !== void 0 ? sanitizeString(req.body.address, 300) : req.user.address;
    const updated = await storeService.updateUser(req.user.id, { name, phone, address });
    if (!updated) {
      sendError(res, 404, "User not found.");
      return;
    }
    sendSuccess(res, 200, "Profile updated successfully.", {
      user: storeService.toPublicUser(updated)
    });
  } catch {
    sendError(res, 500, "Could not update profile. Please try again.");
  }
}
async function changePassword(req, res) {
  if (!req.user) {
    sendError(res, 401, "Authentication required.");
    return;
  }
  try {
    const currentPassword = String(req.body.currentPassword || "");
    const newPassword = String(req.body.newPassword || "");
    const user = await storeService.findUserById(req.user.id);
    if (!user) {
      sendError(res, 404, "User not found.");
      return;
    }
    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      sendError(res, 400, "Current password is incorrect.");
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await storeService.updateUser(user.id, { password: passwordHash });
    sendSuccess(res, 200, "Password updated successfully.");
  } catch {
    sendError(res, 500, "Could not change password. Please try again.");
  }
}
async function forgotPassword(req, res) {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const user = await storeService.findUserByEmail(email);
    if (!user) {
      sendSuccess(res, 200, "If an account matches that email, reset instructions have been prepared.");
      return;
    }
    const rawToken = crypto4.randomBytes(24).toString("hex");
    const tokenHash = crypto4.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
    await storeService.updateUser(user.id, {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt
    });
    sendSuccess(res, 200, "Password reset token generated (valid for 15 minutes).", {
      ...env.nodeEnv !== "production" ? { resetToken: rawToken, expiresAt } : {}
    });
  } catch {
    sendError(res, 500, "Could not process password reset request.");
  }
}
async function resetPassword(req, res) {
  try {
    const token = sanitizeString(req.body.token, 128);
    const newPassword = String(req.body.newPassword || "");
    const tokenHash = crypto4.createHash("sha256").update(token).digest("hex");
    const user = await storeService.findUserByResetTokenHash(tokenHash);
    if (!user) {
      sendError(res, 400, "Reset token is invalid or has expired.");
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await storeService.updateUser(user.id, {
      password: passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null
    });
    sendSuccess(res, 200, "Password has been reset. You may now sign in.");
  } catch {
    sendError(res, 500, "Could not reset password. Please try again.");
  }
}
async function getAdminSetupStatus(_req, res) {
  try {
    const configuredViaEnv = Boolean(env.adminPasscode);
    const claimed = await storeService.hasAdminUser();
    sendSuccess(res, 200, "Admin status retrieved.", {
      setupRequired: !configuredViaEnv && !claimed,
      configuredViaEnv,
      claimed
    });
  } catch {
    sendSuccess(res, 200, "Admin status retrieved.", {
      setupRequired: false,
      configuredViaEnv: Boolean(env.adminPasscode),
      claimed: false
    });
  }
}
async function setupInitialAdmin(req, res) {
  try {
    if (env.adminPasscode) {
      sendError(res, 403, "Admin credentials are managed via environment configuration.");
      return;
    }
    if (await storeService.hasAdminUser()) {
      sendError(res, 409, "Initial administrator account has already been claimed.");
      return;
    }
    const name = sanitizeString(req.body.name, 100) || "Store Administrator";
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || "");
    if (env.adminEmail && email !== env.adminEmail) {
      sendError(res, 403, "Only the authorized store owner email can claim admin access.");
      return;
    }
    if (await storeService.findUserByEmail(email)) {
      sendError(res, 409, "An account with this email already exists. Choose a different admin email.");
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await storeService.createUser({
      name,
      email,
      password: passwordHash,
      phone: sanitizeString(req.body.phone, 24),
      address: "",
      role: "admin"
    });
    const publicUser = storeService.toPublicUser(admin);
    const token = signAuthToken(publicUser);
    setAuthCookie(res, token);
    sendSuccess(res, 201, "Administrator account created and locked successfully.", {
      user: publicUser,
      token
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      sendError(res, 409, "An account with this email already exists.");
      return;
    }
    sendError(res, 500, "Could not complete admin setup.");
  }
}

// backend/routes/authRoutes.ts
var router3 = Router3();
router3.post(
  "/register",
  authLimiter,
  [
    body3("name").trim().isLength({ min: 2, max: 100 }).withMessage("Name must be between 2 and 100 characters."),
    body3("email").trim().isEmail().toLowerCase().withMessage("Please provide a valid email address."),
    body3("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters long."),
    body3("phone").optional().trim().isLength({ max: 24 }),
    body3("address").optional().trim().isLength({ max: 300 })
  ],
  validateRequest,
  register
);
router3.post(
  "/login",
  authLimiter,
  [
    body3("email").trim().isEmail().toLowerCase().withMessage("Please provide a valid email address."),
    body3("password").notEmpty().withMessage("Password is required.")
  ],
  validateRequest,
  login
);
router3.post("/logout", logout);
router3.get("/me", verifyToken, getProfile);
router3.get("/profile", verifyToken, getProfile);
router3.put(
  "/profile",
  verifyToken,
  [
    body3("name").optional().trim().isLength({ min: 2, max: 100 }),
    body3("phone").optional().trim().isLength({ max: 24 }),
    body3("address").optional().trim().isLength({ max: 300 })
  ],
  validateRequest,
  updateProfile
);
router3.put(
  "/change-password",
  verifyToken,
  [
    body3("currentPassword").notEmpty().withMessage("Current password is required."),
    body3("newPassword").isLength({ min: 8 }).withMessage("New password must be at least 8 characters long.")
  ],
  validateRequest,
  changePassword
);
router3.post(
  "/forgot-password",
  authLimiter,
  [body3("email").trim().isEmail().toLowerCase().withMessage("Please provide a valid email address.")],
  validateRequest,
  forgotPassword
);
router3.post(
  "/reset-password",
  authLimiter,
  [
    body3("token").trim().notEmpty().withMessage("Reset token is required."),
    body3("newPassword").isLength({ min: 8 }).withMessage("New password must be at least 8 characters long.")
  ],
  validateRequest,
  resetPassword
);
router3.get("/admin/status", getAdminSetupStatus);
router3.post(
  "/admin/setup",
  authLimiter,
  [
    body3("name").optional().trim().isLength({ min: 2, max: 100 }),
    body3("email").trim().isEmail().toLowerCase().withMessage("Please provide a valid admin email."),
    body3("password").isLength({ min: 8 }).withMessage("Admin password must be at least 8 characters.")
  ],
  validateRequest,
  setupInitialAdmin
);
var authRoutes_default = router3;

// backend/routes/cartRoutes.ts
import { Router as Router4 } from "express";
import { body as body4 } from "express-validator";

// backend/controllers/cartController.ts
async function formatCart(userId) {
  const [cart, productMap] = await Promise.all([
    storeService.getOrCreateCart(userId),
    storeService.getProductMap()
  ]);
  return calculateCartTotals(cart.products, productMap);
}
async function getCart(req, res) {
  sendSuccess(res, 200, "Cart loaded.", await formatCart(req.user.id));
}
async function addToCart(req, res) {
  const productId = sanitizeString(req.body.productId, 80);
  const quantity = Math.max(1, Math.min(20, Math.floor(Number(req.body.quantity) || 1)));
  const product = await storeService.findProductById(productId);
  if (!product) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const selectedSize = sanitizeString(req.body.selectedSize, 30) || product.sizes[0] || "One Size";
  const selectedColor = sanitizeString(req.body.selectedColor, 40) || product.colors[0] || "Default";
  const cart = await storeService.getOrCreateCart(req.user.id);
  const existing = cart.products.find(
    (item) => item.productId === productId && item.selectedSize === selectedSize && item.selectedColor === selectedColor
  );
  const nextQty = (existing ? existing.quantity : 0) + quantity;
  if (nextQty > product.stock) {
    sendError(res, 400, `Only ${product.stock} item(s) of "${product.name}" available in stock.`);
    return;
  }
  if (existing) {
    existing.quantity = nextQty;
  } else {
    cart.products.push({ productId, quantity, selectedSize, selectedColor });
  }
  await storeService.saveCart(cart);
  sendSuccess(res, 200, "Added to cart.", await formatCart(req.user.id));
}
async function updateCartItem(req, res) {
  const productId = sanitizeString(req.body.productId, 80);
  const quantity = Math.floor(Number(req.body.quantity));
  const selectedSize = sanitizeString(req.body.selectedSize, 30);
  const selectedColor = sanitizeString(req.body.selectedColor, 40);
  const cart = await storeService.getOrCreateCart(req.user.id);
  const idx = cart.products.findIndex(
    (item) => item.productId === productId && (!selectedSize || item.selectedSize === selectedSize) && (!selectedColor || item.selectedColor === selectedColor)
  );
  if (idx === -1) {
    sendError(res, 404, "Cart item not found.");
    return;
  }
  if (quantity <= 0) {
    cart.products.splice(idx, 1);
  } else {
    const product = await storeService.findProductById(productId);
    if (!product) {
      sendError(res, 404, "Product no longer exists.");
      return;
    }
    if (quantity > product.stock) {
      sendError(res, 400, `Only ${product.stock} unit(s) available in stock.`);
      return;
    }
    cart.products[idx].quantity = quantity;
  }
  await storeService.saveCart(cart);
  sendSuccess(res, 200, "Cart updated.", await formatCart(req.user.id));
}
async function removeCartItem(req, res) {
  const productId = sanitizeString(req.params.productId, 80);
  const selectedSize = sanitizeString(req.query.size, 30);
  const selectedColor = sanitizeString(req.query.color, 40);
  const cart = await storeService.getOrCreateCart(req.user.id);
  const before = cart.products.length;
  cart.products = cart.products.filter((item) => {
    if (item.productId !== productId) return true;
    if (selectedSize && item.selectedSize !== selectedSize) return true;
    if (selectedColor && item.selectedColor !== selectedColor) return true;
    return false;
  });
  if (cart.products.length === before) {
    sendError(res, 404, "Item not found in cart.");
    return;
  }
  await storeService.saveCart(cart);
  sendSuccess(res, 200, "Item removed from cart.", await formatCart(req.user.id));
}
async function clearCart(req, res) {
  const cart = await storeService.getOrCreateCart(req.user.id);
  cart.products = [];
  await storeService.saveCart(cart);
  sendSuccess(res, 200, "Cart cleared.", await formatCart(req.user.id));
}

// backend/routes/cartRoutes.ts
var router4 = Router4();
router4.use(verifyToken);
router4.get("/", getCart);
router4.post(
  ["/", "/add"],
  [
    body4("productId").trim().notEmpty().withMessage("Product ID is required."),
    body4("quantity").optional().isInt({ min: 1, max: 20 }).withMessage("Quantity must be between 1 and 20.")
  ],
  validateRequest,
  addToCart
);
router4.put(
  "/update",
  [
    body4("productId").trim().notEmpty().withMessage("Product ID is required."),
    body4("quantity").isInt({ min: 0, max: 20 }).withMessage("Quantity must be between 0 and 20.")
  ],
  validateRequest,
  updateCartItem
);
router4.put(
  "/:productId",
  [body4("quantity").isInt({ min: 0, max: 20 }).withMessage("Quantity must be between 0 and 20.")],
  validateRequest,
  (req, res) => {
    req.body.productId = req.params.productId;
    return updateCartItem(req, res);
  }
);
router4.delete("/clear", clearCart);
router4.delete(["/remove/:productId", "/:productId"], removeCartItem);
var cartRoutes_default = router4;

// backend/routes/categoryRoutes.ts
import { Router as Router5 } from "express";
import { body as body5 } from "express-validator";

// backend/controllers/categoryController.ts
async function listCategories(_req, res) {
  const categories = await storeService.listCategories();
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  sendSuccess(res, 200, "Categories loaded.", categories);
}
async function createCategory(req, res) {
  const name = sanitizeString(req.body.name, 80);
  const slug = (sanitizeString(req.body.slug, 60) || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug || !name) {
    sendError(res, 400, "Category name is required.");
    return;
  }
  const existing = (await storeService.listCategories()).find((c) => c.slug === slug);
  if (existing) {
    sendError(res, 409, `Category "${slug}" already exists.`);
    return;
  }
  const imageRaw = sanitizeString(req.body.image, 300);
  const category = await storeService.createCategory({
    name,
    slug,
    description: sanitizeString(req.body.description, 300),
    image: imageRaw && isValidSafeUrl(imageRaw) ? imageRaw : "/assets/fashionhub/prod-mens-shirt.jpg",
    icon: sanitizeString(req.body.icon, 40) || "grid"
  });
  sendSuccess(res, 201, "Category created successfully.", category);
}
async function deleteCategory(req, res) {
  const result = await storeService.deleteCategory(req.params.id);
  if (!result.ok) {
    sendError(res, 400, result.reason || "Could not delete category.");
    return;
  }
  sendSuccess(res, 200, "Category deleted.");
}

// backend/routes/categoryRoutes.ts
var router5 = Router5();
router5.get("/", listCategories);
router5.post(
  "/",
  verifyToken,
  requireRole("admin"),
  [
    body5("name").trim().isLength({ min: 2, max: 80 }).withMessage("Category name is required."),
    body5("slug").optional().trim().isLength({ max: 60 }),
    body5("description").optional().trim().isLength({ max: 300 })
  ],
  validateRequest,
  createCategory
);
router5.delete("/:id", verifyToken, requireRole("admin"), deleteCategory);
var categoryRoutes_default = router5;

// backend/routes/couponRoutes.ts
import { Router as Router6 } from "express";
import { body as body6 } from "express-validator";
var router6 = Router6();
router6.get("/active", listActiveCoupons);
router6.post(
  "/validate",
  verifyToken,
  [body6("code").trim().isLength({ min: 2, max: 40 }).withMessage("Coupon code is required.")],
  validateRequest,
  applyCoupon
);
router6.get("/", verifyToken, requireRole("admin"), adminListCoupons);
router6.post(
  "/",
  verifyToken,
  requireRole("admin"),
  [
    body6("code").trim().isLength({ min: 3, max: 40 }).withMessage("Code must be 3-40 characters."),
    body6("discountType").isIn(["percentage", "fixed"]).withMessage("Type must be percentage or fixed."),
    body6("discountValue").isFloat({ gt: 0 }).withMessage("Discount value must be greater than 0.")
  ],
  validateRequest,
  adminCreateCoupon
);
router6.put(
  "/:id",
  verifyToken,
  requireRole("admin"),
  [body6("active").isBoolean()],
  validateRequest,
  adminToggleCoupon
);
router6.delete("/:id", verifyToken, requireRole("admin"), adminDeleteCoupon);
var couponRoutes_default = router6;

// backend/routes/newsletterRoutes.ts
import { Router as Router7 } from "express";
import { body as body7 } from "express-validator";

// backend/controllers/newsletterController.ts
async function subscribeNewsletter(req, res) {
  const email = sanitizeString(req.body.email, 160).toLowerCase();
  const { record, alreadySubscribed } = await storeService.subscribeNewsletter(email);
  sendSuccess(
    res,
    alreadySubscribed ? 200 : 201,
    alreadySubscribed ? "You are already subscribed to FashionHub updates." : "Welcome to FashionHub! You are subscribed to new arrivals and offers.",
    { email: record.email, alreadySubscribed }
  );
}

// backend/routes/newsletterRoutes.ts
var router7 = Router7();
router7.post(
  "/subscribe",
  authLimiter,
  [body7("email").trim().isEmail().normalizeEmail().withMessage("Please enter a valid email address.")],
  validateRequest,
  subscribeNewsletter
);
var newsletterRoutes_default = router7;

// backend/routes/orderRoutes.ts
import { Router as Router8 } from "express";
import { body as body8 } from "express-validator";
var router8 = Router8();
router8.use(verifyToken);
router8.post(
  "/",
  [
    body8("shippingAddress.fullName").trim().isLength({ min: 2, max: 100 }).withMessage("Full name is required."),
    body8("shippingAddress.phone").trim().isLength({ min: 6, max: 24 }).withMessage("Valid phone number is required."),
    body8("shippingAddress.street").trim().isLength({ min: 4, max: 200 }).withMessage("Street address is required."),
    body8("shippingAddress.city").trim().isLength({ min: 2, max: 80 }).withMessage("City is required."),
    body8("shippingAddress.state").trim().isLength({ min: 2, max: 80 }).withMessage("State is required."),
    body8("shippingAddress.postalCode").trim().isLength({ min: 4, max: 16 }).withMessage("Postal code is required."),
    body8("paymentMethod").isIn(["razorpay", "cod"]).withMessage("Payment method must be razorpay or cod."),
    body8("couponCode").optional({ nullable: true }).trim().isLength({ max: 40 })
  ],
  validateRequest,
  createOrder
);
router8.get("/my-orders", getMyOrders);
router8.get("/", requireRole("admin"), listAllOrders);
router8.get("/:id", getOrderById);
router8.put("/:id/status", requireRole("admin"), updateOrderStatus);
router8.put("/:id/cancel", cancelOrder);
var orderRoutes_default = router8;

// backend/routes/paymentRoutes.ts
import { Router as Router9 } from "express";
import { body as body9 } from "express-validator";

// backend/controllers/paymentController.ts
import crypto6 from "crypto";

// backend/services/paymentService.ts
import crypto5 from "crypto";

// backend/config/razorpay.ts
import Razorpay from "razorpay";
var razorpayClient = env.razorpay.isLiveConfigured ? new Razorpay({
  key_id: env.razorpay.keyId,
  key_secret: env.razorpay.keySecret
}) : null;

// backend/services/paymentService.ts
async function createRazorpayOrder(amountInInr, receipt) {
  const amountPaise = Math.round(amountInInr * 100);
  if (razorpayClient && env.razorpay.isLiveConfigured) {
    const order = await razorpayClient.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      payment_capture: true
    });
    return {
      razorpayOrderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: env.razorpay.keyId,
      mode: "live"
    };
  }
  const sandboxOrderId = `order_fh_${crypto5.randomBytes(6).toString("hex")}`;
  return {
    razorpayOrderId: sandboxOrderId,
    amount: amountPaise,
    currency: "INR",
    keyId: null,
    mode: "sandbox"
  };
}
function getActiveRazorpaySecret() {
  return env.razorpay.isLiveConfigured ? env.razorpay.keySecret : env.razorpay.webhookSecret;
}
function verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, signature) {
  const expected = generateRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    getActiveRazorpaySecret()
  );
  return timingSafeEqualHex(expected, signature);
}
function createSandboxSignatureForVerification(razorpayOrderId, razorpayPaymentId) {
  if (env.razorpay.isLiveConfigured) return null;
  return generateRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    getActiveRazorpaySecret()
  );
}
function verifyWebhook(rawBody, signature) {
  return verifyRazorpayWebhookSignature(rawBody, signature, env.razorpay.webhookSecret);
}

// backend/controllers/paymentController.ts
async function initiateRazorpayPayment(req, res) {
  const orderId = sanitizeString(req.body.orderId, 80);
  const order = await storeService.findOrderById(orderId);
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if (req.user.role !== "admin" && order.userId !== req.user.id) {
    sendError(res, 403, "Unauthorized payment initiation attempt.");
    return;
  }
  if (order.paymentStatus === "paid") {
    sendError(res, 409, "This order has already been paid.");
    return;
  }
  if (order.orderStatus === "cancelled") {
    sendError(res, 400, "Cannot pay for a cancelled order.");
    return;
  }
  const rzpOrder = await createRazorpayOrder(order.totalAmount, order.orderNumber);
  await storeService.updateOrder(order.id, { razorpayOrderId: rzpOrder.razorpayOrderId });
  await storeService.recordPayment({
    orderId: order.id,
    provider: rzpOrder.mode === "live" ? "razorpay" : "razorpay-sandbox",
    method: "razorpay",
    amount: order.totalAmount,
    currency: rzpOrder.currency,
    status: "pending",
    razorpayOrderId: rzpOrder.razorpayOrderId
  });
  const sandboxPaymentId = rzpOrder.mode === "sandbox" ? `pay_fh_${crypto6.randomBytes(6).toString("hex")}` : null;
  const sandboxSignature = rzpOrder.mode === "sandbox" && sandboxPaymentId ? createSandboxSignatureForVerification(rzpOrder.razorpayOrderId, sandboxPaymentId) : null;
  sendSuccess(res, 200, "Razorpay payment order created.", {
    orderId: order.id,
    orderNumber: order.orderNumber,
    razorpayOrderId: rzpOrder.razorpayOrderId,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: rzpOrder.keyId,
    mode: rzpOrder.mode,
    ...rzpOrder.mode === "sandbox" ? { sandboxPaymentId, sandboxSignature } : {}
  });
}
async function verifyRazorpayPayment(req, res) {
  const orderId = sanitizeString(req.body.orderId, 80);
  const razorpayOrderId = sanitizeString(req.body.razorpayOrderId, 120);
  const razorpayPaymentId = sanitizeString(req.body.razorpayPaymentId, 120);
  const razorpaySignature = sanitizeString(req.body.razorpaySignature, 200);
  const order = await storeService.findOrderById(orderId);
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if (req.user.role !== "admin" && order.userId !== req.user.id) {
    sendError(res, 403, "Unauthorized payment verification attempt.");
    return;
  }
  if (order.paymentStatus === "paid") {
    sendSuccess(res, 200, "Payment was already verified.", order);
    return;
  }
  if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
    sendError(res, 400, "Razorpay order ID mismatch.");
    return;
  }
  const isValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    await storeService.updateOrder(order.id, { paymentStatus: "failed" });
    await storeService.recordPayment({
      orderId: order.id,
      provider: "razorpay",
      method: "razorpay",
      amount: order.totalAmount,
      currency: "INR",
      status: "failed",
      razorpayOrderId,
      razorpayPaymentId,
      failureReason: "Invalid HMAC signature"
    });
    sendError(res, 400, "Invalid payment signature. Transaction could not be verified.");
    return;
  }
  const stockResult = await storeService.deductStockForOrder(order);
  if (!stockResult.ok) {
    await storeService.updateOrder(order.id, {
      paymentStatus: "refunded",
      orderStatus: "cancelled",
      razorpayPaymentId
    });
    sendError(
      res,
      409,
      `Item "${stockResult.missingItem}" went out of stock. Payment marked for refund.`
    );
    return;
  }
  const updated = await storeService.updateOrder(order.id, {
    paymentStatus: "paid",
    orderStatus: "confirmed",
    razorpayOrderId,
    razorpayPaymentId
  });
  await storeService.recordPayment({
    orderId: order.id,
    provider: "razorpay",
    method: "razorpay",
    amount: order.totalAmount,
    currency: "INR",
    status: "paid",
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
  });
  const cart = await storeService.getOrCreateCart(order.userId);
  cart.products = [];
  await storeService.saveCart(cart);
  sendSuccess(res, 200, "Payment verified and order confirmed.", updated);
}
async function markPaymentFailed(req, res) {
  const order = await storeService.findOrderById(sanitizeString(req.body.orderId, 80));
  if (!order) {
    sendError(res, 404, "Order not found.");
    return;
  }
  if (req.user.role !== "admin" && order.userId !== req.user.id) {
    sendError(res, 403, "Unauthorized.");
    return;
  }
  if (order.paymentStatus === "paid") {
    sendError(res, 409, "Paid orders cannot be marked as failed.");
    return;
  }
  const updated = await storeService.updateOrder(order.id, { paymentStatus: "failed" });
  await storeService.recordPayment({
    orderId: order.id,
    provider: "razorpay",
    method: order.paymentMethod,
    amount: order.totalAmount,
    currency: "INR",
    status: "failed",
    razorpayOrderId: order.razorpayOrderId || null,
    failureReason: "Cancelled or failed by customer"
  });
  sendSuccess(res, 200, "Payment marked as failed.", updated);
}
async function handleRazorpayWebhook(req, res) {
  const signature = String(req.headers["x-razorpay-signature"] || "");
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body));
  if (!verifyWebhook(rawBody, signature)) {
    sendError(res, 401, "Invalid webhook signature.");
    return;
  }
  const eventId = sanitizeString(
    req.headers["x-razorpay-event-id"] || req.body?.payload?.payment?.entity?.id,
    120
  );
  if (eventId && await storeService.hasProcessedPaymentEvent(eventId)) {
    sendSuccess(res, 200, "Webhook event already processed.");
    return;
  }
  const eventType = sanitizeString(req.body?.event, 80);
  const entity = req.body?.payload?.payment?.entity;
  const rzpOrderId = sanitizeString(entity?.order_id, 120);
  const rzpPaymentId = sanitizeString(entity?.id, 120);
  if (rzpOrderId) {
    const order = await storeService.findOrderByRazorpayOrderId(rzpOrderId);
    if (order) {
      if (eventType === "payment.captured" && order.paymentStatus !== "paid") {
        await storeService.deductStockForOrder(order);
        await storeService.updateOrder(order.id, {
          paymentStatus: "paid",
          orderStatus: "confirmed",
          razorpayPaymentId: rzpPaymentId
        });
      } else if (eventType === "payment.failed" && order.paymentStatus === "pending") {
        await storeService.updateOrder(order.id, { paymentStatus: "failed" });
      }
      if (eventId) {
        await storeService.markPaymentEventProcessed({
          eventId,
          orderId: order.id,
          status: eventType,
          processedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
  }
  sendSuccess(res, 200, "Webhook processed.");
}

// backend/routes/paymentRoutes.ts
var router9 = Router9();
router9.post("/webhook", handleRazorpayWebhook);
router9.post(
  "/create-order",
  paymentLimiter,
  verifyToken,
  [body9("orderId").trim().notEmpty().withMessage("Order ID is required.")],
  validateRequest,
  initiateRazorpayPayment
);
router9.post(
  "/verify",
  paymentLimiter,
  verifyToken,
  [
    body9("orderId").trim().notEmpty().withMessage("Order ID is required."),
    body9("razorpayOrderId").trim().notEmpty().withMessage("Razorpay order ID is required."),
    body9("razorpayPaymentId").trim().notEmpty().withMessage("Razorpay payment ID is required."),
    body9("razorpaySignature").trim().notEmpty().withMessage("Razorpay signature is required.")
  ],
  validateRequest,
  verifyRazorpayPayment
);
router9.post(
  "/failed",
  paymentLimiter,
  verifyToken,
  [body9("orderId").trim().notEmpty().withMessage("Order ID is required.")],
  validateRequest,
  markPaymentFailed
);
var paymentRoutes_default = router9;

// backend/routes/productRoutes.ts
import { Router as Router10 } from "express";
import { body as body10 } from "express-validator";

// backend/services/mediaService.ts
import fs3 from "fs";

// backend/config/cloudinary.ts
import { v2 as cloudinary } from "cloudinary";
if (env.isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true
  });
}

// backend/services/mediaService.ts
async function uploadProductImage(file) {
  if (env.isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: "fashionhub/products",
        resource_type: "image"
      });
      fs3.promises.unlink(file.path).catch(() => {
      });
      return {
        url: result.secure_url,
        provider: "cloudinary",
        publicId: result.public_id
      };
    } catch (err) {
      console.warn("Cloudinary upload failed; keeping validated local file.", err.message);
    }
  }
  return {
    url: `/uploads/${file.filename}`,
    provider: "local"
  };
}

// backend/controllers/productController.ts
function parseStringArray(input, fallback = []) {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeString(String(item), 60)).filter(Boolean);
  }
  if (typeof input === "string" && input.trim()) {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => sanitizeString(String(item), 60)).filter(Boolean);
      }
    } catch {
      return input.split(",").map((s) => sanitizeString(s, 60)).filter(Boolean);
    }
  }
  return fallback;
}
async function listProducts(req, res) {
  const query = sanitizeString(req.query.search || req.query.q, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 60).toLowerCase();
  const size = sanitizeString(req.query.size, 30).toLowerCase();
  const sort = sanitizeString(req.query.sort, 40).toLowerCase();
  const offersOnly = req.query.offers === "true";
  const trendingOnly = req.query.trending === "true";
  const minPrice = req.query.minPrice !== void 0 ? Number(req.query.minPrice) : NaN;
  const maxPrice = req.query.maxPrice !== void 0 ? Number(req.query.maxPrice) : NaN;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(String(req.query.limit || "12"), 10) || 12));
  let items = [...await storeService.listProducts()];
  if (query) {
    items = items.filter(
      (p) => p.name.toLowerCase().includes(query) || p.brand.toLowerCase().includes(query) || p.category.toLowerCase().includes(query) || p.description.toLowerCase().includes(query)
    );
  }
  if (category && category !== "all") {
    if (category === "offers") {
      items = items.filter((p) => typeof p.discountPrice === "number" && p.discountPrice < p.price);
    } else {
      items = items.filter((p) => p.category.toLowerCase() === category);
    }
  }
  if (offersOnly) {
    items = items.filter((p) => typeof p.discountPrice === "number" && p.discountPrice < p.price);
  }
  if (trendingOnly) {
    items = items.filter((p) => p.trending);
  }
  if (size) {
    items = items.filter((p) => p.sizes.some((s) => s.toLowerCase() === size));
  }
  if (!Number.isNaN(minPrice)) {
    items = items.filter((p) => getEffectivePrice(p) >= minPrice);
  }
  if (!Number.isNaN(maxPrice)) {
    items = items.filter((p) => getEffectivePrice(p) <= maxPrice);
  }
  switch (sort) {
    case "price_asc":
      items.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case "price_desc":
      items.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case "rating":
    case "popular":
      items.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case "newest":
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    default:
      items.sort(
        (a, b) => Number(Boolean(b.trending)) - Number(Boolean(a.trending)) || b.reviewCount - a.reviewCount
      );
      break;
  }
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const paginated = items.slice(start, start + limit);
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=180");
  sendSuccess(res, 200, "Products fetched successfully.", paginated, {
    total,
    page,
    limit,
    totalPages
  });
}
async function searchProducts(req, res) {
  req.query.search = req.query.q || req.query.search || "";
  await listProducts(req, res);
}
async function getProductsByCategory(req, res) {
  req.query.category = req.params.category;
  await listProducts(req, res);
}
async function getProductById(req, res) {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const reviews = await storeService.listReviewsByProduct(product.id);
  sendSuccess(res, 200, "Product retrieved.", { ...product, reviews });
}
async function createProduct(req, res) {
  const name = sanitizeString(req.body.name, 140);
  const description = sanitizeString(req.body.description, 2e3);
  const category = sanitizeString(req.body.category, 60).toLowerCase();
  const brand = sanitizeString(req.body.brand, 80) || "FashionHub Studio";
  const price = Number(req.body.price);
  const discountPrice = req.body.discountPrice !== void 0 && req.body.discountPrice !== "" && req.body.discountPrice !== null ? Number(req.body.discountPrice) : null;
  const stock = Math.max(0, Math.floor(Number(req.body.stock) || 0));
  const sizes = parseStringArray(req.body.sizes, ["S", "M", "L", "XL"]);
  const colors = parseStringArray(req.body.colors, ["Black"]);
  if (discountPrice !== null && discountPrice >= price) {
    sendError(res, 400, "Discount price must be less than the regular price.");
    return;
  }
  const uploadedImages = [];
  const files = req.files || (req.file ? [req.file] : []);
  for (const file of files) {
    const uploaded = await uploadProductImage(file);
    uploadedImages.push(uploaded.url);
  }
  const bodyImages = parseStringArray(req.body.images).filter(isValidSafeUrl);
  const images = uploadedImages.length > 0 ? [...uploadedImages, ...bodyImages] : bodyImages;
  const product = await storeService.createProduct({
    name,
    description,
    price,
    discountPrice,
    category,
    brand,
    images: images.length > 0 ? images : ["/assets/fashionhub/prod-mens-shirt.jpg"],
    sizes: sizes.length > 0 ? sizes : ["One Size"],
    colors: colors.length > 0 ? colors : ["Black"],
    stock,
    featured: req.body.featured === true || req.body.featured === "true",
    trending: req.body.trending === true || req.body.trending === "true",
    newArrival: req.body.newArrival === true || req.body.newArrival === "true",
    bestSeller: req.body.bestSeller === true || req.body.bestSeller === "true"
  });
  sendSuccess(res, 201, "Product created successfully.", product);
}
async function updateProduct(req, res) {
  const existing = await storeService.findProductById(req.params.id);
  if (!existing) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const patch = {};
  if (req.body.name !== void 0) patch.name = sanitizeString(req.body.name, 140);
  if (req.body.description !== void 0)
    patch.description = sanitizeString(req.body.description, 2e3);
  if (req.body.category !== void 0)
    patch.category = sanitizeString(req.body.category, 60).toLowerCase();
  if (req.body.brand !== void 0) patch.brand = sanitizeString(req.body.brand, 80);
  if (req.body.price !== void 0) patch.price = Number(req.body.price);
  if (req.body.discountPrice !== void 0) {
    patch.discountPrice = req.body.discountPrice === "" || req.body.discountPrice === null ? null : Number(req.body.discountPrice);
  }
  if (req.body.stock !== void 0)
    patch.stock = Math.max(0, Math.floor(Number(req.body.stock)));
  if (req.body.sizes !== void 0) patch.sizes = parseStringArray(req.body.sizes, existing.sizes);
  if (req.body.colors !== void 0)
    patch.colors = parseStringArray(req.body.colors, existing.colors);
  if (req.body.featured !== void 0)
    patch.featured = req.body.featured === true || req.body.featured === "true";
  if (req.body.trending !== void 0)
    patch.trending = req.body.trending === true || req.body.trending === "true";
  if (req.body.newArrival !== void 0)
    patch.newArrival = req.body.newArrival === true || req.body.newArrival === "true";
  if (req.body.bestSeller !== void 0)
    patch.bestSeller = req.body.bestSeller === true || req.body.bestSeller === "true";
  const finalPrice = typeof patch.price === "number" ? patch.price : existing.price;
  const finalDiscount = patch.discountPrice !== void 0 ? patch.discountPrice : existing.discountPrice;
  if (typeof finalDiscount === "number" && finalDiscount >= finalPrice) {
    sendError(res, 400, "Discount price must be less than the regular price.");
    return;
  }
  const files = req.files || (req.file ? [req.file] : []);
  if (files.length > 0) {
    const uploadedUrls = [];
    for (const file of files) {
      const uploaded = await uploadProductImage(file);
      uploadedUrls.push(uploaded.url);
    }
    patch.images = [...uploadedUrls, ...existing.images].slice(0, 6);
  } else if (req.body.images !== void 0) {
    const parsed = parseStringArray(req.body.images).filter(isValidSafeUrl);
    if (parsed.length > 0) patch.images = parsed;
  }
  const updated = await storeService.updateProduct(req.params.id, patch);
  sendSuccess(res, 200, "Product updated successfully.", updated);
}
async function deleteProduct(req, res) {
  const deleted = await storeService.deleteProduct(req.params.id);
  if (!deleted) {
    sendError(res, 404, "Product not found.");
    return;
  }
  sendSuccess(res, 200, "Product deleted successfully.");
}

// backend/controllers/reviewController.ts
async function listProductReviews(req, res) {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const reviews = await storeService.listReviewsByProduct(product.id);
  sendSuccess(res, 200, "Reviews loaded.", reviews);
}
async function addProductReview(req, res) {
  const product = await storeService.findProductById(req.params.id);
  if (!product) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const userId = req.user.id;
  if (await storeService.hasUserReviewedProduct(userId, product.id)) {
    sendError(res, 409, "You have already reviewed this product.");
    return;
  }
  const orderId = await storeService.hasUserPurchasedProduct(userId, product.id);
  if (!orderId && req.user.role !== "admin") {
    sendError(
      res,
      403,
      "Only verified purchasers can review this product. Complete an order first to leave feedback."
    );
    return;
  }
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body.rating))));
  const comment = sanitizeString(req.body.comment, 1e3);
  const review = await storeService.addReview({
    userId,
    userName: req.user.name,
    productId: product.id,
    orderId,
    rating,
    comment,
    verifiedPurchase: Boolean(orderId)
  });
  sendSuccess(res, 201, "Review submitted. Thank you for your feedback!", review);
}

// backend/routes/productRoutes.ts
var router10 = Router10();
router10.get("/", listProducts);
router10.get("/search", searchProducts);
router10.get("/category/:category", getProductsByCategory);
router10.get("/:id/reviews", listProductReviews);
router10.post(
  "/:id/reviews",
  verifyToken,
  [
    body10("rating").isInt({ min: 1, max: 5 }).withMessage("Rating must be between 1 and 5."),
    body10("comment").trim().isLength({ min: 3, max: 1e3 }).withMessage("Please share a brief review (at least 3 characters).")
  ],
  validateRequest,
  addProductReview
);
router10.get("/:id", getProductById);
router10.post(
  "/",
  verifyToken,
  requireRole("admin"),
  imageUpload.array("images", 5),
  [
    body10("name").trim().isLength({ min: 2, max: 140 }).withMessage("Product name is required."),
    body10("description").trim().isLength({ min: 10, max: 2e3 }).withMessage("Product description must be at least 10 characters."),
    body10("price").isFloat({ gt: 0 }).withMessage("Price must be a positive number."),
    body10("category").trim().notEmpty().withMessage("Category is required."),
    body10("stock").optional().isInt({ min: 0 }).withMessage("Stock must be zero or greater.")
  ],
  validateRequest,
  createProduct
);
router10.put(
  "/:id",
  verifyToken,
  requireRole("admin"),
  imageUpload.array("images", 5),
  [
    body10("price").optional().isFloat({ gt: 0 }).withMessage("Price must be a positive number."),
    body10("stock").optional().isInt({ min: 0 }).withMessage("Stock must be zero or greater.")
  ],
  validateRequest,
  updateProduct
);
router10.delete("/:id", verifyToken, requireRole("admin"), deleteProduct);
var productRoutes_default = router10;

// backend/routes/wishlistRoutes.ts
import { Router as Router11 } from "express";
import { body as body11 } from "express-validator";

// backend/controllers/wishlistController.ts
async function formatWishlist(userId) {
  const [wl, productMap] = await Promise.all([
    storeService.getOrCreateWishlist(userId),
    storeService.getProductMap()
  ]);
  return {
    productIds: wl.products,
    products: wl.products.map((id) => productMap.get(id)).filter(Boolean)
  };
}
async function getWishlist(req, res) {
  sendSuccess(res, 200, "Wishlist loaded.", await formatWishlist(req.user.id));
}
async function addToWishlist(req, res) {
  const productId = sanitizeString(req.body.productId, 80);
  if (!await storeService.findProductById(productId)) {
    sendError(res, 404, "Product not found.");
    return;
  }
  const wl = await storeService.getOrCreateWishlist(req.user.id);
  if (!wl.products.includes(productId)) {
    wl.products.unshift(productId);
    await storeService.saveWishlist(wl);
  }
  sendSuccess(res, 200, "Added to wishlist.", await formatWishlist(req.user.id));
}
async function removeFromWishlist(req, res) {
  const productId = sanitizeString(req.params.productId, 80);
  const wl = await storeService.getOrCreateWishlist(req.user.id);
  wl.products = wl.products.filter((id) => id !== productId);
  await storeService.saveWishlist(wl);
  sendSuccess(res, 200, "Removed from wishlist.", await formatWishlist(req.user.id));
}

// backend/routes/wishlistRoutes.ts
var router11 = Router11();
router11.use(verifyToken);
router11.get("/", getWishlist);
router11.post(
  ["/", "/add"],
  [body11("productId").trim().notEmpty().withMessage("Product ID is required.")],
  validateRequest,
  addToWishlist
);
router11.delete(["/remove/:productId", "/:productId"], removeFromWishlist);
var wishlistRoutes_default = router11;

// backend/routes/index.ts
var router12 = Router12();
router12.get("/health", (_req, res) => {
  sendSuccess(res, 200, "FashionHub API is healthy.", {
    status: "ok",
    database: isPostgresConnected() ? "postgresql-prisma" : "local-fallback",
    persistentDb: isPostgresConnected(),
    payments: env.razorpay.isLiveConfigured ? "razorpay-live" : "razorpay-sandbox",
    media: env.isCloudinaryConfigured ? "cloudinary" : "local-uploads"
  });
});
router12.use("/auth", authRoutes_default);
router12.use("/products", productRoutes_default);
router12.use("/categories", categoryRoutes_default);
router12.use("/cart", cartRoutes_default);
router12.use("/wishlist", wishlistRoutes_default);
router12.use("/addresses", addressRoutes_default);
router12.use("/coupons", couponRoutes_default);
router12.use("/orders", orderRoutes_default);
router12.use("/payments", paymentRoutes_default);
router12.use("/admin", adminRoutes_default);
router12.use("/newsletter", newsletterRoutes_default);
var routes_default = router12;

// backend/app.ts
function createApiApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      frameguard: false
    })
  );
  const allowedOrigins = /* @__PURE__ */ new Set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    ...env.frontendUrl ? env.frontendUrl.split(",").map((u) => u.trim().replace(/\/$/, "")).filter(Boolean) : []
  ]);
  app2.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin) || origin.endsWith(".run.app") || origin.endsWith(".vercel.app")) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Razorpay-Signature", "X-Razorpay-Event-Id"]
    })
  );
  app2.use(cookieParser());
  app2.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        if ((req.url || "").includes("/payments/webhook")) {
          req.rawBody = buf;
        }
      }
    })
  );
  app2.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app2.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === "object") {
      req.query = stripMongoOperators(req.query);
    }
    next();
  });
  app2.use("/api", async (_req, _res, next) => {
    try {
      await connectDatabase();
    } catch {
    }
    next();
  });
  app2.get("/uploads/:filename", (req, res) => {
    const safePath = resolveSafePath(UPLOADS_DIR, req.params.filename);
    if (!safePath || !fs4.existsSync(safePath)) {
      res.status(404).json({ success: false, message: "Uploaded asset not found." });
      return;
    }
    res.sendFile(safePath);
  });
  app2.use("/api", apiLimiter, routes_default);
  app2.use("/api", notFoundHandler);
  app2.use(errorHandler);
  return app2;
}

// backend/vercelEntry.ts
var app = createApiApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};
