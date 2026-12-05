import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { jsonError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

function mapStatus(fulfillmentStatus: string) {
  switch (fulfillmentStatus) {
    case 'DELIVERED':
      return 'Delivered';
    case 'DISPATCHED':
      return 'Dispatched (24h Express)';
    case 'RETURN_REQUESTED':
      return 'Return Requested';
    case 'RETURNED_TO_VAULT':
      return 'Returned to Vault';
    default:
      return 'Confirmed';
  }
}

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ orders: [] });
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: user.id,
        source: 'WEB',
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      orders: orders.map((o) => ({
        id: o.id,
        trackingId: o.trackingId,
        productId: o.productId,
        productTitle: o.productTitle,
        productImage: o.productImage,
        price: Math.round(o.pricePaise / 100),
        size: o.size,
        paymentMethod: o.paymentMethod,
        paymentDetails: o.paymentDetails,
        status: mapStatus(o.fulfillmentStatus),
        createdAt: o.createdAt.getTime(),
        hubLocation: o.hubLocation,
        userRole: (user.demoPersona as 'shopper-a' | 'shopper-b' | 'merchant') || 'shopper-a',
        userPhone: 'Verified Session',
        canReturn: o.fulfillmentStatus === 'DELIVERED',
        rfidTag: o.rfidTag,
        source: o.source,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
