import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { checkoutReservation } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const body = await req.json();
    const method = body?.method as 'upi' | 'card' | 'cod';
    if (!method || !['upi', 'card', 'cod'].includes(method)) {
      return NextResponse.json(
        { error: { code: 'INVALID_PAYMENT_METHOD', message: 'Payment method must be upi, card, or cod.' } },
        { status: 422 }
      );
    }

    const { order, deduplicated } = await checkoutReservation({
      reservationId: context.params.id,
      userId: user.id,
      userLabel: user.name,
      userHub: user.hub,
      method,
      idempotencyKey: body?.idempotencyKey ? String(body.idempotencyKey) : undefined,
      source: 'WEB',
    });

    return NextResponse.json({
      deduplicated,
      order: {
        id: order.id,
        trackingId: order.trackingId,
        productId: order.productId,
        productTitle: order.productTitle,
        productImage: order.productImage,
        price: Math.round(order.pricePaise / 100),
        size: order.size,
        paymentMethod: order.paymentMethod,
        paymentDetails: order.paymentDetails,
        status:
          order.fulfillmentStatus === 'DELIVERED'
            ? 'Delivered'
            : order.fulfillmentStatus === 'DISPATCHED'
            ? 'Dispatched (24h Express)'
            : order.fulfillmentStatus === 'RETURN_REQUESTED'
            ? 'Return Requested'
            : order.fulfillmentStatus === 'RETURNED_TO_VAULT'
            ? 'Returned to Vault'
            : 'Confirmed',
        createdAt: order.createdAt.getTime(),
        hubLocation: order.hubLocation,
        userRole: (user.demoPersona as 'shopper-a' | 'shopper-b' | 'merchant') || 'shopper-a',
        userPhone: 'Verified Session',
        canReturn: order.fulfillmentStatus === 'DELIVERED',
        rfidTag: order.rfidTag,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
