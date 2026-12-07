import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import {
  reserveVariantStock,
  checkoutReservation,
  reconcileExpiredReservations,
  submitReturnScan,
  approveReturnToVault,
  DomainError,
} from '@/lib/server/commerce';
import { signSessionToken, verifySessionToken } from '@/lib/server/auth';

describe('Fit&Flash 2.0 Transactional Commerce & Security', () => {
  let testProductId: string;
  let testVariantId: string;
  let testUserIds: string[] = [];
  let merchantId: string;

  beforeAll(async () => {
    await ensureSeeded();
    const merchant = await prisma.user.findUniqueOrThrow({
      where: { demoPersona: 'merchant' },
    });
    merchantId = merchant.id;

    // Create isolated test product with 5 units in size M
    const slug = `test-race-${crypto.randomBytes(4).toString('hex')}`;
    const prod = await prisma.product.create({
      data: {
        slug,
        title: 'Concurrency Test Sneaker',
        brand: 'Fit&Flash Test',
        category: 'sneakers',
        description: 'Isolated test fixture',
        detailsJson: '["Test"]',
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600',
        galleryJson: '["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600"]',
        modelType: 'sneaker',
        status: 'live',
        dropEndTime: new Date(Date.now() + 3600 * 1000),
        variants: {
          create: {
            size: 'UK 9',
            sku: `${slug.toUpperCase()}-UK9`,
            pricePaise: 449900,
            availableStock: 5,
            initialStock: 5,
          },
        },
      },
      include: { variants: true },
    });
    testProductId = prod.id;
    testVariantId = prod.variants[0].id;

    // Create 25 isolated test shoppers
    for (let i = 0; i < 25; i++) {
      const u = await prisma.user.create({
        data: {
          email: `race-${slug}-${i}@test.local`,
          name: `Race Shopper ${i}`,
          role: 'SHOPPER',
        },
      });
      testUserIds.push(u.id);
    }
  }, 30000);

  afterAll(async () => {
    const testProds = await prisma.product.findMany({
      where: {
        OR: [
          { id: testProductId },
          { title: { startsWith: 'Concurrency Test Sneaker' } },
        ],
      },
      select: { id: true },
    });
    const prodIds = testProds.map((p) => p.id);
    if (prodIds.length > 0) {
      const orders = await prisma.order.findMany({
        where: { productId: { in: prodIds } },
        select: { id: true },
      });
      const orderIds = orders.map((o) => o.id);
      if (orderIds.length > 0) {
        await prisma.vaultListing.deleteMany({ where: { productId: { in: prodIds } } });
        await prisma.returnRequest.deleteMany({ where: { orderId: { in: orderIds } } });
        await prisma.paymentEvent.deleteMany({ where: { orderId: { in: orderIds } } });
        await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
      }
      await prisma.reservation.deleteMany({ where: { productId: { in: prodIds } } });
      await prisma.product.deleteMany({ where: { id: { in: prodIds } } });
    }
    await prisma.liveEvent.deleteMany({
      where: {
        OR: [
          { details: { contains: 'Concurrency Test Sneaker' } },
          { userLabel: { startsWith: 'Race-' } },
          { userLabel: 'Buyer-0' },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
    await prisma.$disconnect();
  }, 30000);

  it('prevents overselling under 25 concurrent reservation attempts for 5 units', async () => {
    const results = await Promise.allSettled(
      testUserIds.map((userId, idx) =>
        reserveVariantStock({
          userId,
          userLabel: `Race-${idx}`,
          productId: testProductId,
          size: 'UK 9',
          idempotencyKey: `race-${testProductId}-${idx}`,
          source: 'WEB',
        })
      )
    );

    const successes = results.filter((r) => r.status === 'fulfilled');
    const failures = results.filter((r) => r.status === 'rejected');

    expect(successes.length).toBe(5);
    expect(failures.length).toBe(20);

    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: testVariantId },
    });
    expect(variant.availableStock).toBe(0);
  });

  it('restores stock exactly once when expired reservations are reconciled repeatedly', async () => {
    // Expire all 5 active reservations from the race test
    await prisma.reservation.updateMany({
      where: { productId: testProductId, status: 'ACTIVE' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const firstRestored = await reconcileExpiredReservations();
    const secondRestored = await reconcileExpiredReservations();

    expect(firstRestored).toBe(5);
    expect(secondRestored).toBe(0);

    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: testVariantId },
    });
    expect(variant.availableStock).toBe(5);
  });

  it('enforces idempotent checkout, RFID validation, and single Vault listing per return', async () => {
    const buyerId = testUserIds[0];
    const { reservation } = await reserveVariantStock({
      userId: buyerId,
      userLabel: 'Buyer-0',
      productId: testProductId,
      size: 'UK 9',
      idempotencyKey: `chk-res-${testProductId}`,
    });

    const firstCheckout = await checkoutReservation({
      reservationId: reservation.id,
      userId: buyerId,
      userLabel: 'Buyer-0',
      userHub: 'Bengaluru Hub - Indiranagar',
      method: 'upi',
      idempotencyKey: `chk-order-${reservation.id}`,
    });
    const duplicateCheckout = await checkoutReservation({
      reservationId: reservation.id,
      userId: buyerId,
      userLabel: 'Buyer-0',
      userHub: 'Bengaluru Hub - Indiranagar',
      method: 'upi',
      idempotencyKey: `chk-order-${reservation.id}`,
    });

    expect(duplicateCheckout.deduplicated).toBe(true);
    expect(duplicateCheckout.order.id).toBe(firstCheckout.order.id);

    // Order starts CONFIRMED, not DELIVERED
    expect(firstCheckout.order.fulfillmentStatus).toBe('CONFIRMED');

    // Return before delivery rejected
    await expect(
      submitReturnScan({
        orderId: firstCheckout.order.id,
        userId: buyerId,
        userLabel: 'Buyer-0',
        rfidTag: firstCheckout.order.rfidTag,
      })
    ).rejects.toBeInstanceOf(DomainError);

    // Mark delivered, then test wrong RFID vs right RFID
    await prisma.order.update({
      where: { id: firstCheckout.order.id },
      data: { fulfillmentStatus: 'DELIVERED' },
    });

    await expect(
      submitReturnScan({
        orderId: firstCheckout.order.id,
        userId: buyerId,
        userLabel: 'Buyer-0',
        rfidTag: 'WRONG-TAG',
      })
    ).rejects.toBeInstanceOf(DomainError);

    const returnReq = await submitReturnScan({
      orderId: firstCheckout.order.id,
      userId: buyerId,
      userLabel: 'Buyer-0',
      rfidTag: firstCheckout.order.rfidTag,
    });

    // Approve return twice -> exactly one VaultListing, preserves sneaker modelType
    const firstApproval = await approveReturnToVault(returnReq.id, merchantId);
    const secondApproval = await approveReturnToVault(returnReq.id, merchantId);

    expect(secondApproval.deduplicated).toBe(true);
    expect(secondApproval.vaultListing.id).toBe(firstApproval.vaultListing.id);
    expect(firstApproval.vaultListing.modelType).toBe('sneaker');
    expect(firstApproval.vaultListing.discountedPricePaise).toBe(Math.round(449900 * 0.9));
  });

  it('rejects tampered session tokens', () => {
    const token = signSessionToken('user-123', 'SHOPPER');
    expect(verifySessionToken(token)?.userId).toBe('user-123');
    const tampered = `${token.slice(0, -4)}XXXX`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('auto-refreshes expired seeded drops while still rejecting expired custom drops', async () => {
    const seededSlug = `ff-prod-test-${crypto.randomBytes(3).toString('hex')}`;
    const customSlug = `custom-test-${crypto.randomBytes(3).toString('hex')}`;
    const pastTime = new Date(Date.now() - 60_000);

    const [seededProd, customProd] = await Promise.all([
      prisma.product.create({
        data: {
          slug: seededSlug,
          title: 'Concurrency Test Sneaker Seeded',
          brand: 'Fit&Flash Test',
          category: 'hoodies',
          description: 'Seeded drop expiry test',
          detailsJson: '["Test"]',
          image: '/products/ff-prod-05.jpg',
          galleryJson: '["/products/ff-prod-05.jpg"]',
          modelType: 'hoodie',
          status: 'live',
          dropEndTime: pastTime,
          variants: {
            create: {
              size: 'L',
              sku: `${seededSlug.toUpperCase()}-L`,
              pricePaise: 349900,
              availableStock: 2,
              initialStock: 2,
            },
          },
        },
      }),
      prisma.product.create({
        data: {
          slug: customSlug,
          title: 'Concurrency Test Sneaker Custom',
          brand: 'Fit&Flash Test',
          category: 'hoodies',
          description: 'Custom drop expiry test',
          detailsJson: '["Test"]',
          image: '/products/ff-prod-05.jpg',
          galleryJson: '["/products/ff-prod-05.jpg"]',
          modelType: 'hoodie',
          status: 'live',
          dropEndTime: pastTime,
          variants: {
            create: {
              size: 'L',
              sku: `${customSlug.toUpperCase()}-L`,
              pricePaise: 349900,
              availableStock: 2,
              initialStock: 2,
            },
          },
        },
      }),
    ]);

    const buyerId = testUserIds[1];
    const { reservation } = await reserveVariantStock({
      userId: buyerId,
      userLabel: 'Race-1',
      productId: seededProd.id,
      size: 'L',
      idempotencyKey: `seeded-refresh-${seededProd.id}`,
    });
    expect(reservation.status).toBe('ACTIVE');

    await expect(
      reserveVariantStock({
        userId: testUserIds[2],
        userLabel: 'Race-2',
        productId: customProd.id,
        size: 'L',
        idempotencyKey: `custom-expired-${customProd.id}`,
      })
    ).rejects.toMatchObject({ code: 'DROP_ENDED' });
  });
});
