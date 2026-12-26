import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { reconcileExpiredReservations } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    if (!user || user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Merchant role required.' } },
        { status: 403 }
      );
    }

    await reconcileExpiredReservations();
    const now = new Date();

    const [
      activeLocksCount,
      webOrders,
      simOrders,
      settledReservations,
      consumedReservations,
      products,
      returns,
      events,
    ] = await Promise.all([
      prisma.reservation.count({ where: { status: 'ACTIVE', expiresAt: { gt: now } } }),
      prisma.order.findMany({
        select: { pricePaise: true, fulfillmentStatus: true },
      }),
      prisma.order.count({ where: { source: 'SIMULATOR' } }),
      prisma.reservation.count({
        where: { status: { in: ['CONSUMED', 'EXPIRED', 'CANCELLED'] } },
      }),
      prisma.reservation.count({ where: { status: 'CONSUMED' } }),
      prisma.product.findMany({ include: { variants: true } }),
      prisma.returnRequest.findMany({
        include: { order: { select: { productTitle: true, productImage: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.liveEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    // Net revenue excludes refunded/returned-to-vault orders; includes live + simulator orders
    const netRevenuePaise = webOrders
      .filter((o) => o.fulfillmentStatus !== 'RETURNED_TO_VAULT')
      .reduce((sum, o) => sum + o.pricePaise, 0);

    // Exact cohort conversion rate without artificial 94% cap (OPS-05)
    const conversionRate =
      settledReservations > 0
        ? Math.round((consumedReservations / settledReservations) * 100)
        : null;

    const vaultItemsCount = products.filter(
      (p) => p.status === 'local-vault' && p.variants.some((v) => v.availableStock > 0)
    ).length;
    const soldOutCount = products.filter(
      (p) => p.status === 'sold-out' || p.variants.every((v) => v.availableStock === 0)
    ).length;

    return NextResponse.json({
      stats: {
        activeLocksCount,
        totalRevenue: Math.round(netRevenuePaise / 100),
        conversionRate,
        simulatorOrdersCount: simOrders,
        vaultItemsCount,
        soldOutCount,
      },
      returns: returns.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        productId: r.productId,
        productTitle: r.order.productTitle,
        productImage: r.order.productImage,
        size: r.size,
        price: Math.round(r.pricePaise / 100),
        shopperId: r.userId,
        hubLocation: r.hubLocation,
        rfidTag: r.rfidTag,
        condition: r.condition,
        status: r.status.toLowerCase(),
        timestamp: r.createdAt.getTime(),
      })),
      events: events.map((e) => ({
        id: e.id,
        timestamp: e.createdAt.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
        user: e.userLabel,
        action: e.action,
        details: e.details,
        status: e.status,
        source: e.source,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
