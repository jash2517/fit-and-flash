import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { reserveVariantStock, checkoutReservation, reconcileExpiredReservations } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

/**
 * Executes a real transactional reservation/checkout burst using the isolated SIMULATOR
 * account so the Merchant Ops Console demonstrates genuine DB contention without polluting
 * real shopper orders or real net revenue (OPS-01, OPS-02, OPS-03).
 */
export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    await reconcileExpiredReservations();
    const user = await getSessionUser();
    if (!user || user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Merchant role required.' } },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const burstSize = Math.min(Math.max(Number(body?.burstSize || 1), 1), 10);

    const simUser = await prisma.user.findUnique({
      where: { email: 'sim-bot@fitandflash.internal' },
    });
    if (!simUser) {
      return NextResponse.json(
        { error: { code: 'SIM_USER_MISSING', message: 'Simulator user not initialized.' } },
        { status: 500 }
      );
    }

    const liveVariants = await prisma.productVariant.findMany({
      where: {
        availableStock: { gt: 0 },
        product: { status: 'live', dropEndTime: { gt: new Date() } },
      },
      include: { product: true },
      take: 20,
    });

    if (liveVariants.length === 0) {
      return NextResponse.json({
        attempted: 0,
        reserved: 0,
        checkedOut: 0,
        conflicts: 0,
        durationMs: 0,
        message: 'No live in-stock variants available for simulation.',
      });
    }

    const startedAt = Date.now();
    let reserved = 0;
    let checkedOut = 0;
    let conflicts = 0;

    const tasks = Array.from({ length: burstSize }, async (_, idx) => {
      const target = liveVariants[Math.floor(Math.random() * liveVariants.length)];
      const botLabel = `SimBot-${Math.floor(100 + Math.random() * 899)}`;

      try {
        const { reservation } = await reserveVariantStock({
          userId: simUser.id,
          userLabel: botLabel,
          productId: target.productId,
          size: target.size,
          source: 'SIMULATOR',
        });
        reserved += 1;

        // 50% of simulator locks proceed to simulated checkout
        if (idx % 2 === 0) {
          await checkoutReservation({
            reservationId: reservation.id,
            userId: simUser.id,
            userLabel: botLabel,
            userHub: 'Bengaluru Hub - Indiranagar',
            method: 'upi',
            source: 'SIMULATOR',
          });
          checkedOut += 1;
        }
      } catch {
        conflicts += 1;
      }
    });

    await Promise.all(tasks);
    const durationMs = Date.now() - startedAt;

    return NextResponse.json({
      attempted: burstSize,
      reserved,
      checkedOut,
      conflicts,
      durationMs,
    });
  } catch (err) {
    return jsonError(err);
  }
}
