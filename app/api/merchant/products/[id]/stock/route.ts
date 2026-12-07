import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { distributeStockAcrossSizes } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { jsonError, serializeProduct } from '@/lib/server/http';

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Merchant role required.' } },
        { status: 403 }
      );
    }

    const body = await req.json();
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: context.params.id }, { slug: context.params.id }] },
      include: { variants: true },
    });

    if (!product) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Product not found.' } },
        { status: 404 }
      );
    }

    // Either adjust total available stock OR trigger flash drop timer
    if (body?.triggerMinutes !== undefined) {
      const mins = Number(body.triggerMinutes);
      if (!Number.isFinite(mins) || mins <= 0 || mins > 10080) {
        return NextResponse.json(
          { error: { code: 'INVALID_DURATION', message: 'Duration must be between 1 and 10080 minutes.' } },
          { status: 422 }
        );
      }

      const updated = await prisma.product.update({
        where: { id: product.id },
        data: {
          dropEndTime: new Date(Date.now() + mins * 60 * 1000),
          status: product.variants.some((v) => v.availableStock > 0) ? 'live' : product.status,
        },
        include: { variants: true },
      });

      return NextResponse.json({ product: serializeProduct(updated) });
    }

    const newStock = Number(body?.stockCount);
    if (!Number.isInteger(newStock) || newStock < 0) {
      return NextResponse.json(
        { error: { code: 'INVALID_STOCK', message: 'Stock must be a non-negative integer.' } },
        { status: 422 }
      );
    }

    const sizes = product.variants.map((v) => v.size);
    const distributed = distributeStockAcrossSizes(newStock, sizes);

    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < product.variants.length; i++) {
        const v = product.variants[i];
        const nextQty = distributed[i] ?? 0;
        const delta = nextQty - v.availableStock;
        await tx.productVariant.update({
          where: { id: v.id },
          data: { availableStock: nextQty },
        });
        if (delta !== 0) {
          await tx.inventoryLedger.create({
            data: {
              variantId: v.id,
              action: 'RESTOCK',
              delta,
              actorId: user.id,
              referenceId: product.id,
              note: `Merchant adjusted stock for ${product.title} (${v.size})`,
            },
          });
        }
      }

      const now = new Date();
      const nextStatus =
        product.status === 'local-vault'
          ? 'local-vault'
          : newStock > 0
          ? 'live'
          : 'sold-out';

      await tx.product.update({
        where: { id: product.id },
        data: {
          status: nextStatus,
          ...(nextStatus === 'live' && product.dropEndTime <= now
            ? { dropEndTime: new Date(now.getTime() + 7200 * 1000) }
            : {}),
        },
      });
    });

    const refreshed = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      include: { variants: true },
    });

    return NextResponse.json({ product: serializeProduct(refreshed) });
  } catch (err) {
    return jsonError(err);
  }
}
