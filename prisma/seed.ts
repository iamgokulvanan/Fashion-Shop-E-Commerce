import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_REVIEWS } from '../backend/utils/seedData';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Seeding FashionHub PostgreSQL database...');

  // 1. Seed categories
  const categoryIdBySlug = new Map<string, string>();
  for (const cat of SEED_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        image: cat.image,
        icon: cat.icon,
      },
      create: {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        image: cat.image,
        icon: cat.icon,
      },
    });
    categoryIdBySlug.set(saved.slug, saved.id);
  }

  // 2. Seed products & product_images
  for (const prod of SEED_PRODUCTS) {
    const categoryId = categoryIdBySlug.get(prod.category) || categoryIdBySlug.values().next().value!;
    const existing = await prisma.product.findUnique({ where: { id: prod.id } });
    if (!existing) {
      await prisma.product.create({
        data: {
          id: prod.id,
          name: prod.name,
          description: prod.description,
          price: prod.price,
          discountPrice: prod.discountPrice ?? null,
          categoryId,
          categorySlug: prod.category,
          brand: prod.brand,
          sizes: prod.sizes,
          colors: prod.colors,
          stock: prod.stock,
          rating: prod.rating,
          reviewCount: prod.reviewCount,
          featured: Boolean(prod.featured),
          trending: Boolean(prod.trending),
          newArrival: Boolean(prod.featured),
          bestSeller: Boolean(prod.trending),
          images: {
            create: prod.images.map((url, idx) => ({
              url,
              sortOrder: idx,
            })),
          },
        },
      });
    }
  }

  // 3. Seed sample reviewer accounts + initial reviews (only if absent)
  for (const rev of SEED_REVIEWS) {
    const email = `${rev.userId}@seed.fashionhub.local`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        id: rev.userId,
        name: rev.userName,
        email,
        password: await bcrypt.hash('DisabledSeedAccount!2026', 10),
        role: 'customer',
      },
    });
    await prisma.review.upsert({
      where: { userId_productId: { userId: user.id, productId: rev.productId } },
      update: {},
      create: {
        id: rev.id,
        userId: user.id,
        userName: rev.userName,
        productId: rev.productId,
        rating: rev.rating,
        comment: rev.comment,
        verifiedPurchase: true,
      },
    });
  }

  // 4. Seed starter coupons
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);

  await prisma.coupon.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      description: '10% off your first FashionHub order (up to ₹500).',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscount: 500,
      usageLimit: 500,
      perUserLimit: 1,
      active: true,
      expiresAt: nextYear,
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'SAVE250' },
    update: {},
    create: {
      code: 'SAVE250',
      description: 'Flat ₹250 off on orders above ₹1,999.',
      discountType: 'fixed',
      discountValue: 250,
      minOrderAmount: 1999,
      usageLimit: 300,
      perUserLimit: 2,
      active: true,
      expiresAt: nextYear,
    },
  });

  // 5. Optional env-configured admin account
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (adminEmail && adminPass && adminPass.length >= 8) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: 'admin' },
      create: {
        name: 'Store Administrator',
        email: adminEmail,
        password: await bcrypt.hash(adminPass, 10),
        role: 'admin',
      },
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
