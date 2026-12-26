import crypto from 'crypto';
import { prisma, ensureDbReady, withDbWriteLock } from './prisma';
import { ensureSeeded, distributeStockAcrossSizes } from './seed';
import { INITIAL_PRODUCTS } from '@/data/initialProducts';

export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

const RESERVATION_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SIMULATOR_RESERVATION_TTL_MS = 60 * 1000; // 1 minute for synthetic simulator locks
const SEEDED_DROP_ROLL_MS = 3 * 60 * 60 * 1000; // 3 hours

/**
 * Rolls expired seeded live drops forward so demo storefront drops and the
 * traffic simulator remain active instead of locking out all items after 2-3h.
 */
export async function refreshExpiredSeededDrops(): Promise<number> {
  await ensureDbReady();
  const now = new Date();
  const nextDropEnd = new Date(now.getTime() + SEEDED_DROP_ROLL_MS);
  const res = await prisma.product.updateMany({
    where: {
      slug: { startsWith: 'ff-prod-' },
      status: 'live',
      dropEndTime: { lte: now },
    },
    data: { dropEndTime: nextDropEnd },
  });
  return res.count;
}

/**
 * Atomically expires any ACTIVE reservations whose expiresAt <= now
 * and restores their stock to ProductVariant exactly once.
 */
export async function reconcileExpiredReservations(): Promise<number> {
  await ensureDbReady();
  await refreshExpiredSeededDrops();
  const now = new Date();
  const expiredList = await prisma.reservation.findMany({
    where: { status: 'ACTIVE', expiresAt: { lte: now } },
    select: { id: true, variantId: true, productId: true, quantity: true },
  });

  let restoredCount = 0;

  for (const res of expiredList) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.reservation.updateMany({
        where: { id: res.id, status: 'ACTIVE', expiresAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });

      if (updated.count === 0) return;

      await tx.productVariant.update({
        where: { id: res.variantId },
        data: { availableStock: { increment: res.quantity } },
      });

      await tx.inventoryLedger.create({
        data: {
          variantId: res.variantId,
          action: 'EXPIRE',
          delta: res.quantity,
          referenceId: res.id,
          note: '10-minute reservation expired; stock restored',
        },
      });

      const product = await tx.product.findUnique({
        where: { id: res.productId },
        include: { variants: true },
      });

      if (product && product.status === 'sold-out' && product.dropEndTime > now) {
        const total = product.variants.reduce((acc, v) => acc + v.availableStock, 0);
        if (total > 0) {
          await tx.product.update({
            where: { id: product.id },
            data: { status: 'live' },
          });
        }
      }

      restoredCount += 1;
    });
  }

  return restoredCount;
}

export interface ReserveInput {
  userId: string;
  userLabel: string;
  productId: string;
  size: string;
  idempotencyKey?: string;
  source?: 'WEB' | 'SIMULATOR';
}

export async function reserveVariantStock(input: ReserveInput) {
  await ensureSeeded();
  await reconcileExpiredReservations();

  const source = input.source ?? 'WEB';
  const now = new Date();
  const ttlMs = source === 'SIMULATOR' ? SIMULATOR_RESERVATION_TTL_MS : RESERVATION_TTL_MS;
  const expiresAt = new Date(now.getTime() + ttlMs);

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx.reservation.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: input.userId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { product: true },
      });
      if (existing) {
        return { reservation: existing, deduplicated: true };
      }
    }

    if (source !== 'SIMULATOR') {
      const activeForUser = await tx.reservation.findFirst({
        where: {
          userId: input.userId,
          status: 'ACTIVE',
          expiresAt: { gt: now },
        },
      });
      if (activeForUser) {
        throw new DomainError(
          'ACTIVE_RESERVATION_EXISTS',
          'You already have an active 10-minute lock. Complete or cancel it before locking another item.',
          409
        );
      }
    }

    const product = await tx.product.findFirst({
      where: {
        OR: [{ id: input.productId }, { slug: input.productId }],
      },
      include: { variants: true },
    });

    if (!product) {
      throw new DomainError('PRODUCT_NOT_FOUND', 'Product not found.', 404);
    }

    if (product.status === 'live' && product.dropEndTime <= now) {
      throw new DomainError('DROP_ENDED', 'This flash drop window has closed.', 409);
    }

    const variant = product.variants.find((v) => v.size === input.size);
    if (!variant) {
      throw new DomainError('VARIANT_NOT_FOUND', `Size ${input.size} is not available for this item.`, 404);
    }

    // Conditional atomic decrement: prevents overselling under concurrency
    const decremented = await tx.productVariant.updateMany({
      where: {
        id: variant.id,
        availableStock: { gte: 1 },
      },
      data: {
        availableStock: { decrement: 1 },
      },
    });

    if (decremented.count === 0) {
      throw new DomainError('OUT_OF_STOCK', `Size ${input.size} is sold out.`, 409);
    }

    const reservation = await tx.reservation.create({
      data: {
        userId: input.userId,
        variantId: variant.id,
        productId: product.id,
        size: variant.size,
        pricePaise: variant.pricePaise,
        quantity: 1,
        status: 'ACTIVE',
        idempotencyKey: input.idempotencyKey ?? null,
        expiresAt,
      },
      include: { product: true },
    });

    await tx.inventoryLedger.create({
      data: {
        variantId: variant.id,
        action: 'RESERVE',
        delta: -1,
        actorId: input.userId,
        referenceId: reservation.id,
        note: `Locked ${product.title} (${variant.size})`,
      },
    });

    const refreshedVariants = await tx.productVariant.findMany({
      where: { productId: product.id },
    });
    const remainingTotal = refreshedVariants.reduce((sum, v) => sum + v.availableStock, 0);
    if (remainingTotal === 0 && product.status === 'live') {
      await tx.product.update({
        where: { id: product.id },
        data: { status: 'sold-out' },
      });
    }

    await tx.liveEvent.create({
      data: {
        userLabel: input.userLabel,
        action: 'LOCK_STOCK',
        details: `Locked ${product.title} (${variant.size}) for 10m`,
        status: 'info',
        source,
      },
    });

    return { reservation, deduplicated: false };
  }, { timeout: 15000, maxWait: 10000 }));
}

export async function cancelReservation(reservationId: string, userId: string) {
  await ensureSeeded();
  const now = new Date();

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    const existing = await tx.reservation.findUnique({
      where: { id: reservationId },
      include: { product: true },
    });

    if (!existing) {
      throw new DomainError('RESERVATION_NOT_FOUND', 'Reservation not found.', 404);
    }
    if (existing.userId !== userId) {
      throw new DomainError('FORBIDDEN', 'You do not own this reservation.', 403);
    }
    if (existing.status === 'CANCELLED') {
      return { reservation: existing, restored: false };
    }

    const updated = await tx.reservation.updateMany({
      where: { id: reservationId, userId, status: 'ACTIVE' },
      data: { status: 'CANCELLED' },
    });

    if (updated.count === 0) {
      throw new DomainError('INVALID_STATE', `Reservation is already ${existing.status}.`, 409);
    }

    await tx.productVariant.update({
      where: { id: existing.variantId },
      data: { availableStock: { increment: existing.quantity } },
    });

    await tx.inventoryLedger.create({
      data: {
        variantId: existing.variantId,
        action: 'RELEASE',
        delta: existing.quantity,
        actorId: userId,
        referenceId: existing.id,
        note: `Cancelled lock for ${existing.product.title} (${existing.size})`,
      },
    });

    if (existing.product.status === 'sold-out' && existing.product.dropEndTime > now) {
      await tx.product.update({
        where: { id: existing.productId },
        data: { status: 'live' },
      });
    }

    return {
      reservation: { ...existing, status: 'CANCELLED' },
      restored: true,
    };
  }));
}

export interface CheckoutInput {
  reservationId: string;
  userId: string;
  userLabel: string;
  userHub: string;
  method: 'upi' | 'card' | 'cod';
  paymentDetails?: string;
  idempotencyKey?: string;
  source?: 'WEB' | 'SIMULATOR';
}

export async function checkoutReservation(input: CheckoutInput) {
  await ensureSeeded();
  const now = new Date();
  const source = input.source ?? 'WEB';

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    const existingOrder = await tx.order.findUnique({
      where: { reservationId: input.reservationId },
    });
    if (existingOrder) {
      return { order: existingOrder, deduplicated: true };
    }

    const reservation = await tx.reservation.findUnique({
      where: { id: input.reservationId },
      include: { product: true },
    });

    if (!reservation) {
      throw new DomainError('RESERVATION_NOT_FOUND', 'Valid stock reservation required for checkout.', 404);
    }
    if (reservation.userId !== input.userId) {
      throw new DomainError('FORBIDDEN', 'Reservation belongs to a different account.', 403);
    }
    if (reservation.status !== 'ACTIVE') {
      throw new DomainError('RESERVATION_INACTIVE', `Reservation is ${reservation.status}.`, 409);
    }
    if (reservation.expiresAt <= now) {
      throw new DomainError('RESERVATION_EXPIRED', 'Your 10-minute stock lock has expired.', 409);
    }

    const consumed = await tx.reservation.updateMany({
      where: {
        id: reservation.id,
        userId: input.userId,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
      data: { status: 'CONSUMED' },
    });

    if (consumed.count === 0) {
      throw new DomainError('RESERVATION_EXPIRED', 'Reservation expired or already consumed.', 409);
    }

    const sanitizedDetails =
      input.method === 'upi'
        ? 'Sandbox UPI Verified'
        : input.method === 'card'
        ? 'Sandbox Card Tokenized (**** 4242)'
        : 'Sandbox COD (Verified)';

    const trackingId = `FF-TRK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const rfidTag = `FF-RFID-${crypto.randomInt(1000, 9999)}`;

    const order = await tx.order.create({
      data: {
        trackingId,
        reservationId: reservation.id,
        userId: input.userId,
        variantId: reservation.variantId,
        productId: reservation.productId,
        productTitle: reservation.product.title,
        productImage: reservation.product.image,
        size: reservation.size,
        pricePaise: reservation.pricePaise,
        paymentMethod: input.method,
        paymentDetails: sanitizedDetails,
        paymentStatus: input.method === 'cod' ? 'COD_PENDING' : 'PAID',
        fulfillmentStatus: 'CONFIRMED',
        hubLocation: reservation.product.hubLocation || input.userHub || 'Bengaluru Hub - Indiranagar',
        rfidTag,
        source,
      },
    });

    await tx.paymentEvent.create({
      data: {
        eventKey: input.idempotencyKey || `pay-${order.id}`,
        orderId: order.id,
        reservationId: reservation.id,
        amountPaise: reservation.pricePaise,
        currency: 'INR',
        method: input.method,
        status: 'CONFIRMED',
      },
    });

    await tx.inventoryLedger.create({
      data: {
        variantId: reservation.variantId,
        action: 'SALE',
        delta: 0,
        actorId: input.userId,
        referenceId: order.id,
        note: `Order ${order.trackingId} confirmed`,
      },
    });

    await tx.liveEvent.create({
      data: {
        userLabel: input.userLabel,
        action: 'CHECKOUT_SUCCESS',
        details: `Ordered ${order.productTitle} (${order.size}) via ${input.method.toUpperCase()}`,
        status: 'success',
        source,
      },
    });

    return { order, deduplicated: false };
  }));
}

export async function submitReturnScan(params: {
  orderId: string;
  userId: string;
  userLabel: string;
  rfidTag: string;
  condition?: string;
}) {
  await ensureSeeded();

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { returnRequest: true },
    });

    if (!order) {
      throw new DomainError('ORDER_NOT_FOUND', 'Order not found.', 404);
    }
    if (order.userId !== params.userId) {
      throw new DomainError('FORBIDDEN', 'You can only request returns for your own orders.', 403);
    }
    if (order.fulfillmentStatus !== 'DELIVERED') {
      throw new DomainError(
        'RETURN_NOT_ELIGIBLE',
        'Only delivered orders are eligible for Local Vault return.',
        409
      );
    }
    if (order.returnRequest) {
      throw new DomainError('DUPLICATE_RETURN', 'A return request already exists for this order.', 409);
    }

    const cleanedTag = params.rfidTag.trim();
    if (!cleanedTag || cleanedTag !== order.rfidTag) {
      throw new DomainError(
        'RFID_MISMATCH',
        `Tag verification failed. Expected tag ${order.rfidTag} for this garment.`,
        422
      );
    }

    const returnReq = await tx.returnRequest.create({
      data: {
        orderId: order.id,
        userId: params.userId,
        productId: order.productId,
        variantId: order.variantId,
        size: order.size,
        pricePaise: order.pricePaise,
        hubLocation: order.hubLocation,
        rfidTag: cleanedTag,
        condition: params.condition || 'Mint Unworn - Tag Verified',
        status: 'SCANNED_AND_ROUTED',
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: { fulfillmentStatus: 'RETURN_REQUESTED' },
    });

    await tx.liveEvent.create({
      data: {
        userLabel: params.userLabel,
        action: 'RETURN_SCAN',
        details: `Tag ${cleanedTag} verified -> routed to ${order.hubLocation}`,
        status: 'warn',
        source: 'WEB',
      },
    });

    return returnReq;
  }));
}

export async function approveReturnToVault(returnId: string, merchantId: string) {
  await ensureSeeded();

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    const existing = await tx.returnRequest.findUnique({
      where: { id: returnId },
      include: {
        order: { include: { product: true } },
        vaultListing: true,
      },
    });

    if (!existing) {
      throw new DomainError('RETURN_NOT_FOUND', 'Return request not found.', 404);
    }

    if (existing.status === 'MERCHANT_APPROVED' && existing.vaultListing) {
      return { returnRequest: existing, vaultListing: existing.vaultListing, deduplicated: true };
    }

    const updated = await tx.returnRequest.updateMany({
      where: { id: returnId, status: 'SCANNED_AND_ROUTED' },
      data: { status: 'MERCHANT_APPROVED' },
    });

    if (updated.count === 0) {
      throw new DomainError('INVALID_RETURN_STATE', 'Return request is not in an approvable state.', 409);
    }

    const origProduct = existing.order.product;
    const discountedPricePaise = Math.round(existing.pricePaise * 0.9);

    // Preserve original category, modelType, image & size; omit shopper PII (RET-03, RET-06)
    const vaultListing = await tx.vaultListing.create({
      data: {
        sourceReturnId: existing.id,
        productId: origProduct.id,
        variantId: existing.variantId,
        title: `${origProduct.title} [Local Return]`,
        category: origProduct.category,
        modelType: origProduct.modelType,
        image: origProduct.image,
        size: existing.size,
        originalPricePaise: existing.pricePaise,
        discountedPricePaise,
        discountPercent: 10,
        hubLocation: existing.hubLocation,
        condition: existing.condition,
        availableStock: 1,
      },
    });

    // Also publish as a purchasable Local Vault product card so shoppers can reserve/buy it immediately
    const vaultSlug = `vault-${existing.id.slice(0, 8)}`;
    await tx.product.create({
      data: {
        slug: vaultSlug,
        title: `${origProduct.title} [Local Return]`,
        brand: origProduct.brand,
        category: origProduct.category,
        description: `Verified Local Vault return at ${existing.hubLocation}. Condition: ${existing.condition}. 10% local hub discount applied with 24-hour express dispatch.`,
        detailsJson: JSON.stringify([
          'At Local Hub Near You • 24hr Express Dispatch',
          '10% Local Hub Discount applied',
          `Condition: ${existing.condition}`,
          'Inspected & sanitized',
        ]),
        image: origProduct.image,
        galleryJson: JSON.stringify([origProduct.image]),
        modelType: origProduct.modelType,
        fabricSpec: origProduct.fabricSpec,
        batchCode: `VAULT-${existing.id.slice(0, 6).toUpperCase()}`,
        status: 'local-vault',
        discount: 10,
        hubLocation: existing.hubLocation,
        expressDelivery: true,
        dropEndTime: new Date(Date.now() + 86400 * 1000),
        variants: {
          create: {
            size: existing.size,
            sku: `${vaultSlug.toUpperCase()}-${existing.size.replace(/\s+/g, '')}`,
            pricePaise: discountedPricePaise,
            originalPricePaise: existing.pricePaise,
            availableStock: 1,
            initialStock: 1,
          },
        },
      },
    });

    await tx.order.update({
      where: { id: existing.orderId },
      data: { fulfillmentStatus: 'RETURNED_TO_VAULT' },
    });

    await tx.paymentEvent.create({
      data: {
        eventKey: `refund-${existing.orderId}`,
        orderId: existing.orderId,
        reservationId: existing.order.reservationId,
        amountPaise: existing.pricePaise,
        currency: 'INR',
        method: existing.order.paymentMethod,
        status: 'REFUNDED',
      },
    });

    await tx.inventoryLedger.create({
      data: {
        variantId: existing.variantId,
        action: 'RETURN_APPROVE',
        delta: 1,
        actorId: merchantId,
        referenceId: existing.id,
        note: `Approved return to Local Vault at ${existing.hubLocation}`,
      },
    });

    await tx.liveEvent.create({
      data: {
        userLabel: 'Merchant Ops',
        action: 'VAULT_PUBLISHED',
        details: `Approved ${origProduct.title} (${existing.size}) to ${existing.hubLocation} (-10%)`,
        status: 'success',
        source: 'WEB',
      },
    });

    return { returnRequest: { ...existing, status: 'MERCHANT_APPROVED' }, vaultListing, deduplicated: false };
  }));
}

/**
 * Restores all seeded `ff-prod-*` products to their initial demo stock counts,
 * statuses, and active countdown timers while preserving any active WEB shopper locks.
 */
export async function resetDemoInventory(actorId: string) {
  await ensureSeeded();
  const now = new Date();

  return withDbWriteLock(() => prisma.$transaction(async (tx) => {
    const simUser = await tx.user.findUnique({
      where: { email: 'sim-bot@fitandflash.internal' },
      select: { id: true },
    });

    if (simUser) {
      await tx.reservation.updateMany({
        where: { userId: simUser.id, status: 'ACTIVE' },
        data: { status: 'EXPIRED' },
      });
    }

    const seededBySlug = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
    const dbProducts = await tx.product.findMany({
      where: { slug: { startsWith: 'ff-prod-' } },
      include: { variants: true },
    });

    const activeWebReservations = await tx.reservation.groupBy({
      by: ['variantId'],
      where: {
        status: 'ACTIVE',
        expiresAt: { gt: now },
        ...(simUser ? { userId: { not: simUser.id } } : {}),
      },
      _sum: { quantity: true },
    });
    const activeWebMap = new Map(
      activeWebReservations.map((r) => [r.variantId, r._sum.quantity ?? 0])
    );

    let productsUpdated = 0;
    let variantsUpdated = 0;

    for (const dbProd of dbProducts) {
      const template = seededBySlug.get(dbProd.slug);
      if (!template) continue;

      const sizes = dbProd.variants.map((v) => v.size);
      const targetStocks = distributeStockAcrossSizes(template.stockCount, sizes);

      let totalRestoredStock = 0;
      for (let i = 0; i < dbProd.variants.length; i++) {
        const v = dbProd.variants[i];
        const heldByWeb = activeWebMap.get(v.id) ?? 0;
        const targetQty = Math.max(0, (targetStocks[i] ?? 0) - heldByWeb);
        const delta = targetQty - v.availableStock;
        totalRestoredStock += targetQty;

        if (delta !== 0) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: { availableStock: targetQty },
          });
          await tx.inventoryLedger.create({
            data: {
              variantId: v.id,
              action: 'RESTOCK',
              delta,
              actorId,
              referenceId: dbProd.id,
              note: `Demo inventory reset for ${dbProd.title} (${v.size})`,
            },
          });
          variantsUpdated += 1;
        }
      }

      const nextStatus =
        template.status === 'local-vault'
          ? 'local-vault'
          : totalRestoredStock > 0
          ? 'live'
          : 'sold-out';

      await tx.product.update({
        where: { id: dbProd.id },
        data: {
          status: nextStatus,
          dropEndTime: new Date(now.getTime() + (template.countdownSeconds || 7200) * 1000),
        },
      });
      productsUpdated += 1;
    }

    // Also restore any sold-out Local Vault listings so demo vault items are available
    const vaultProducts = await tx.product.findMany({
      where: { slug: { startsWith: 'ff-vault-' } },
      include: { variants: true },
    });
    for (const vp of vaultProducts) {
      let restored = false;
      for (const v of vp.variants) {
        const heldByWeb = activeWebMap.get(v.id) ?? 0;
        const targetQty = Math.max(0, 1 - heldByWeb);
        if (v.availableStock !== targetQty) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: { availableStock: targetQty },
          });
          variantsUpdated += 1;
          restored = true;
        }
      }
      if (restored || vp.status !== 'local-vault') {
        await tx.product.update({
          where: { id: vp.id },
          data: { status: 'local-vault' },
        });
        productsUpdated += 1;
      }
    }

    await tx.liveEvent.create({
      data: {
        userLabel: 'Merchant Ops',
        action: 'DEMO_RESET',
        details: `Restored ${productsUpdated} seeded drops (${variantsUpdated} variants) to initial demo stock`,
        status: 'info',
        source: 'WEB',
      },
    });

    return { productsUpdated, variantsUpdated };
  }, { timeout: 30000, maxWait: 10000 }));
}
