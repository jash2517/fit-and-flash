import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { jsonError } from '@/lib/server/http';

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Please sign in to join the waitlist.' } },
        { status: 401 }
      );
    }

    const body = await req.json();
    const productId = String(body?.productId || '');
    const size = body?.size ? String(body.size) : undefined;

    const product = await prisma.product.findFirst({
      where: { OR: [{ id: productId }, { slug: productId }] },
      include: { variants: true },
    });

    if (!product || product.variants.length === 0) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Product not found.' } },
        { status: 404 }
      );
    }

    const variant = size
      ? product.variants.find((v) => v.size === size) ?? product.variants[0]
      : product.variants[0];

    const existing = await prisma.waitlistEntry.findUnique({
      where: {
        userId_variantId: {
          userId: user.id,
          variantId: variant.id,
        },
      },
    });

    if (existing) {
      const count = await prisma.waitlistEntry.count({
        where: { variant: { productId: product.id } },
      });
      return NextResponse.json({
        joined: false,
        alreadyOnWaitlist: true,
        waitlistCount: count,
        message: 'You are already on the waitlist for this drop.',
      });
    }

    await prisma.waitlistEntry.create({
      data: {
        userId: user.id,
        variantId: variant.id,
      },
    });

    await prisma.liveEvent.create({
      data: {
        userLabel: user.name,
        action: 'WAITLIST_JOIN',
        details: `Joined waitlist for ${product.title} (${variant.size})`,
        status: 'info',
        source: 'WEB',
      },
    });

    const count = await prisma.waitlistEntry.count({
      where: { variant: { productId: product.id } },
    });

    return NextResponse.json({
      joined: true,
      alreadyOnWaitlist: false,
      waitlistCount: count,
      message: `Waitlist spot confirmed for ${product.title} (simulated restock alert).`,
    });
  } catch (err) {
    return jsonError(err);
  }
}
