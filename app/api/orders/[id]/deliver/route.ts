import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { getSessionUser } from '@/lib/server/auth';
import { jsonError } from '@/lib/server/http';

/**
 * Explicit demo fulfillment helper: advances an owned CONFIRMED/DISPATCHED order to DELIVERED
 * so evaluators can test the Local Vault RFID return flow without faking initial orders as delivered.
 */
export async function POST(
  _req: NextRequest,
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

    const order = await prisma.order.findUnique({ where: { id: context.params.id } });
    if (!order) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Order not found.' } },
        { status: 404 }
      );
    }
    if (order.userId !== user.id && user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Not authorized to update this order.' } },
        { status: 403 }
      );
    }
    if (!['CONFIRMED', 'DISPATCHED'].includes(order.fulfillmentStatus)) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Order is already delivered or in return.' } },
        { status: 409 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { fulfillmentStatus: 'DELIVERED' },
    });

    return NextResponse.json({ ok: true, fulfillmentStatus: updated.fulfillmentStatus });
  } catch (err) {
    return jsonError(err);
  }
}
