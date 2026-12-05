import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded, distributeStockAcrossSizes } from '@/lib/server/seed';
import { getSessionUser } from '@/lib/server/auth';
import { jsonError, serializeProduct } from '@/lib/server/http';

const ALLOWED_CATEGORIES = ['t-shirts', 'hoodies', 'shirts', 'denim', 'sneakers'];
const ALLOWED_MODEL_TYPES = ['apparel', 'hoodie', 'denim', 'sneaker', 'shirt'];

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    if (!user || user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Merchant role required.' } },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = String(body?.title || '').trim();
    const category = String(body?.category || '');
    const price = Number(body?.price);
    const stockCount = Number(body?.stockCount);
    const image = String(body?.image || '').trim();

    if (!title || title.length < 2) {
      return NextResponse.json(
        { error: { code: 'INVALID_TITLE', message: 'Product title is required.' } },
        { status: 422 }
      );
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: { code: 'INVALID_CATEGORY', message: 'Invalid product category.' } },
        { status: 422 }
      );
    }
    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: { code: 'INVALID_PRICE', message: 'Price must be a positive number.' } },
        { status: 422 }
      );
    }
    if (!Number.isInteger(stockCount) || stockCount < 0) {
      return NextResponse.json(
        { error: { code: 'INVALID_STOCK', message: 'Stock must be a non-negative integer.' } },
        { status: 422 }
      );
    }

    const sizes: string[] = Array.isArray(body?.availableSizes) && body.availableSizes.length > 0
      ? body.availableSizes.map((s: unknown) => String(s))
      : category === 'sneakers'
      ? ['UK 8', 'UK 9', 'UK 10']
      : ['S', 'M', 'L', 'XL'];

    const modelType = ALLOWED_MODEL_TYPES.includes(body?.modelType)
      ? String(body.modelType)
      : category === 'sneakers'
      ? 'sneaker'
      : category === 'denim'
      ? 'denim'
      : category === 'hoodies'
      ? 'hoodie'
      : category === 'shirts'
      ? 'shirt'
      : 'apparel';

    const slug = `ff-drop-${crypto.randomBytes(4).toString('hex')}`;
    const sizeStocks = distributeStockAcrossSizes(stockCount, sizes);
    const pricePaise = Math.round(price * 100);
    const originalPricePaise = Math.round((price + 500) * 100);

    const created = await prisma.product.create({
      data: {
        slug,
        title,
        brand: String(body?.brand || 'Fit&Flash Studio'),
        category,
        description: String(body?.description || 'Limited streetwear drop with 3D volumetric sizing.'),
        detailsJson: JSON.stringify(body?.details || ['300 GSM Heavy cotton', 'Pre-shrunk wash']),
        image: image || 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=80',
        galleryJson: JSON.stringify([image || 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=80']),
        modelType,
        fabricSpec: '300 GSM Combed Cotton',
        batchCode: String(body?.batchCode || `DROP-${crypto.randomInt(10, 99)}-BLR`),
        status: stockCount > 0 ? 'live' : 'sold-out',
        dropEndTime: new Date(Date.now() + 7200 * 1000),
        variants: {
          create: sizes.map((size, idx) => ({
            size,
            sku: `${slug.toUpperCase()}-${size.replace(/\s+/g, '')}`,
            pricePaise,
            originalPricePaise,
            availableStock: sizeStocks[idx] ?? 0,
            initialStock: sizeStocks[idx] ?? 0,
          })),
        },
      },
      include: { variants: true },
    });

    await prisma.liveEvent.create({
      data: {
        userLabel: user.name,
        action: 'DROP_CREATED',
        details: `Launched ${created.title} (${stockCount} units)`,
        status: 'success',
        source: 'WEB',
      },
    });

    return NextResponse.json({ product: serializeProduct(created) }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
