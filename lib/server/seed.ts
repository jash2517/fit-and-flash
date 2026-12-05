import { prisma, ensureDbReady } from './prisma';
import { hashPassword } from './auth';
import { INITIAL_PRODUCTS, DEMO_USERS } from '@/data/initialProducts';

let seedPromise: Promise<void> | null = null;

/**
 * Distributes a product's total stockCount across its availableSizes
 * without multiplying stock (INV-07).
 */
export function distributeStockAcrossSizes(totalStock: number, sizes: string[]): number[] {
  if (sizes.length === 0) return [];
  const counts = new Array<number>(sizes.length).fill(0);
  if (totalStock <= 0) return counts;
  for (let i = 0; i < totalStock; i++) {
    counts[i % sizes.length] += 1;
  }
  return counts;
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  await ensureDbReady();

  const existingCount = await prisma.product.count();
  if (existingCount >= INITIAL_PRODUCTS.length) return;

  const defaultShopperHash = hashPassword('fitflash2026');
  const defaultMerchantHash = hashPassword('merchant2026');

  const shopperA = await prisma.user.upsert({
    where: { email: DEMO_USERS['shopper-a'].email },
    update: {},
    create: {
      email: DEMO_USERS['shopper-a'].email,
      name: DEMO_USERS['shopper-a'].name,
      role: 'SHOPPER',
      demoPersona: 'shopper-a',
      passwordHash: defaultShopperHash,
      location: DEMO_USERS['shopper-a'].location,
      hub: DEMO_USERS['shopper-a'].hub,
    },
  });

  await prisma.user.upsert({
    where: { email: DEMO_USERS['shopper-b'].email },
    update: {},
    create: {
      email: DEMO_USERS['shopper-b'].email,
      name: DEMO_USERS['shopper-b'].name,
      role: 'SHOPPER',
      demoPersona: 'shopper-b',
      passwordHash: defaultShopperHash,
      location: DEMO_USERS['shopper-b'].location,
      hub: DEMO_USERS['shopper-b'].hub,
    },
  });

  await prisma.user.upsert({
    where: { email: DEMO_USERS['merchant'].email },
    update: {},
    create: {
      email: DEMO_USERS['merchant'].email,
      name: DEMO_USERS['merchant'].name,
      role: 'MERCHANT',
      demoPersona: 'merchant',
      passwordHash: defaultMerchantHash,
      location: DEMO_USERS['merchant'].location,
      hub: DEMO_USERS['merchant'].hub,
    },
  });

  await prisma.user.upsert({
    where: { email: 'sim-bot@fitandflash.internal' },
    update: {},
    create: {
      email: 'sim-bot@fitandflash.internal',
      name: 'Simulator Bot Pool',
      role: 'SIMULATOR',
      location: 'Synthetic Load Generator',
      hub: 'Bengaluru Hub - Indiranagar',
    },
  });

  const seededProducts: Array<{ id: string; slug: string; firstVariantId: string; size: string; pricePaise: number; title: string; image: string }> = [];

  for (const p of INITIAL_PRODUCTS) {
    const alreadyExists = await prisma.product.findUnique({ where: { slug: p.id } });
    if (alreadyExists) continue;

    const sizeStocks = distributeStockAcrossSizes(p.stockCount, p.availableSizes);
    const sizeInitials = distributeStockAcrossSizes(p.initialStock, p.availableSizes);

    const created = await prisma.product.create({
      data: {
        slug: p.id,
        title: p.title,
        brand: p.brand,
        category: p.category,
        description: p.description,
        detailsJson: JSON.stringify(p.details),
        image: p.image,
        galleryJson: JSON.stringify(p.gallery),
        modelType: p.modelType,
        fabricSpec: p.fabricSpec ?? null,
        batchCode: p.batchCode ?? null,
        status: p.status,
        discount: p.discount ?? null,
        hubLocation: p.hubLocation ?? null,
        expressDelivery: Boolean(p.expressDelivery),
        dropEndTime: new Date(Date.now() + (p.countdownSeconds || 7200) * 1000),
        variants: {
          create: p.availableSizes.map((size, idx) => ({
            size,
            sku: `${p.id.toUpperCase()}-${size.replace(/\s+/g, '')}`,
            pricePaise: Math.round(p.price * 100),
            originalPricePaise: p.originalPrice ? Math.round(p.originalPrice * 100) : null,
            availableStock: sizeStocks[idx] ?? 0,
            initialStock: Math.max(sizeInitials[idx] ?? 0, sizeStocks[idx] ?? 0),
          })),
        },
      },
      include: { variants: true },
    });

    if (created.variants[0]) {
      seededProducts.push({
        id: created.id,
        slug: created.slug,
        firstVariantId: created.variants[0].id,
        size: created.variants[0].size,
        pricePaise: created.variants[0].pricePaise,
        title: created.title,
        image: created.image,
      });
    }
  }

  // Seed one DELIVERED order for shopper-a so return scanning is immediately testable
  const firstProd = seededProducts[0];
  if (firstProd) {
    const res = await prisma.reservation.create({
      data: {
        userId: shopperA.id,
        variantId: firstProd.firstVariantId,
        productId: firstProd.id,
        size: firstProd.size,
        pricePaise: firstProd.pricePaise,
        quantity: 1,
        status: 'CONSUMED',
        expiresAt: new Date(Date.now() - 3600 * 1000),
      },
    });

    await prisma.order.create({
      data: {
        trackingId: 'FF-TRK-88192-BLR',
        reservationId: res.id,
        userId: shopperA.id,
        variantId: firstProd.firstVariantId,
        productId: firstProd.id,
        productTitle: firstProd.title,
        productImage: firstProd.image,
        size: firstProd.size,
        pricePaise: firstProd.pricePaise,
        paymentMethod: 'upi',
        paymentDetails: 'Sandbox UPI Confirmed',
        paymentStatus: 'PAID',
        fulfillmentStatus: 'DELIVERED',
        hubLocation: 'Bengaluru Hub - Indiranagar',
        rfidTag: 'FF-RFID-9021',
        source: 'WEB',
      },
    });
  }

  await prisma.liveEvent.create({
    data: {
      userLabel: 'System',
      action: 'SEED_INIT',
      details: 'Fit&Flash 2.0 transactional inventory initialized',
      status: 'info',
      source: 'WEB',
    },
  });
}
