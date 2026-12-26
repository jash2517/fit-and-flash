import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { reconcileExpiredReservations } from '@/lib/server/commerce';
import { jsonError, serializeProduct } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSeeded();
    await reconcileExpiredReservations();

    const products = await prisma.product.findMany({
      where: {
        slug: { startsWith: 'ff-prod-' },
      },
      include: {
        variants: {
          include: {
            _count: { select: { waitlistEntries: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const formatted = products.map((p) => {
      const dto = serializeProduct(p);
      dto.waitlistCount = p.variants.reduce((sum, v) => sum + v._count.waitlistEntries, 0);
      return dto;
    });

    return NextResponse.json({
      products: formatted,
      serverTime: Date.now(),
    });
  } catch (err) {
    return jsonError(err);
  }
}
