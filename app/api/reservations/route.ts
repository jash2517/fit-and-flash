import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { reconcileExpiredReservations, reserveVariantStock } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSeeded();
    await reconcileExpiredReservations();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ activeLock: null, serverTime: Date.now() });
    }

    const now = new Date();
    const active = await prisma.reservation.findFirst({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!active) {
      return NextResponse.json({ activeLock: null, serverTime: Date.now() });
    }

    return NextResponse.json({
      activeLock: {
        id: active.id,
        productId: active.productId,
        productTitle: active.product.title,
        productImage: active.product.image,
        price: Math.round(active.pricePaise / 100),
        size: active.size,
        userId: active.userId,
        userName: user.name,
        lockedAt: active.createdAt.getTime(),
        expiresAt: active.expiresAt.getTime(),
        remainingSeconds: Math.max(0, Math.floor((active.expiresAt.getTime() - Date.now()) / 1000)),
      },
      serverTime: Date.now(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Please sign in to lock inventory.' } },
        { status: 401 }
      );
    }

    const body = await req.json();
    const productId = String(body?.productId || '');
    const size = String(body?.size || '');
    const idempotencyKey = body?.idempotencyKey ? String(body.idempotencyKey) : undefined;

    if (!productId || !size) {
      return NextResponse.json(
        { error: { code: 'INVALID_PAYLOAD', message: 'productId and size are required.' } },
        { status: 422 }
      );
    }

    const { reservation, deduplicated } = await reserveVariantStock({
      userId: user.id,
      userLabel: user.name,
      productId,
      size,
      idempotencyKey,
      source: 'WEB',
    });

    return NextResponse.json(
      {
        deduplicated,
        reservation: {
          id: reservation.id,
          productId: reservation.productId,
          productTitle: reservation.product.title,
          productImage: reservation.product.image,
          price: Math.round(reservation.pricePaise / 100),
          size: reservation.size,
          userId: reservation.userId,
          userName: user.name,
          lockedAt: reservation.createdAt.getTime(),
          expiresAt: reservation.expiresAt.getTime(),
          remainingSeconds: Math.max(
            0,
            Math.floor((reservation.expiresAt.getTime() - Date.now()) / 1000)
          ),
        },
        serverTime: Date.now(),
      },
      { status: deduplicated ? 200 : 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
