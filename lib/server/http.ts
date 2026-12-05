import { NextResponse } from 'next/server';
import { DomainError } from './commerce';
import { Product } from '@/types';

export function jsonError(err: unknown) {
  if (err instanceof DomainError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.statusCode }
    );
  }
  console.error('[API Error]', err);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } },
    { status: 500 }
  );
}

export function serializeProduct(p: {
  id: string;
  slug: string;
  title: string;
  brand: string;
  category: string;
  description: string;
  detailsJson: string;
  image: string;
  galleryJson: string;
  modelType: string;
  fabricSpec: string | null;
  batchCode: string | null;
  status: string;
  discount: number | null;
  hubLocation: string | null;
  expressDelivery: boolean;
  dropEndTime: Date;
  variants: Array<{
    id: string;
    size: string;
    sku: string;
    pricePaise: number;
    originalPricePaise: number | null;
    availableStock: number;
    initialStock: number;
  }>;
}): Product {
  const totalStock = p.variants.reduce((sum, v) => sum + v.availableStock, 0);
  const totalInitial = p.variants.reduce((sum, v) => sum + v.initialStock, 0);
  const primaryVariant = p.variants[0];
  const dropEndMs = p.dropEndTime.getTime();
  const countdownSeconds = Math.max(0, Math.floor((dropEndMs - Date.now()) / 1000));

  const sizeStock: Record<string, number> = {};
  for (const v of p.variants) {
    sizeStock[v.size] = v.availableStock;
  }

  let details: string[] = [];
  let gallery: string[] = [p.image];
  try {
    details = JSON.parse(p.detailsJson);
  } catch {}
  try {
    gallery = JSON.parse(p.galleryJson);
  } catch {}

  return {
    id: p.id,
    title: p.title,
    brand: p.brand,
    category: p.category as Product['category'],
    price: primaryVariant ? Math.round(primaryVariant.pricePaise / 100) : 0,
    originalPrice: primaryVariant?.originalPricePaise
      ? Math.round(primaryVariant.originalPricePaise / 100)
      : undefined,
    stockCount: totalStock,
    initialStock: totalInitial,
    status: p.status as Product['status'],
    discount: p.discount ?? undefined,
    hubLocation: p.hubLocation ?? undefined,
    expressDelivery: p.expressDelivery,
    image: p.image,
    gallery,
    countdownSeconds,
    dropEndTime: dropEndMs,
    description: p.description,
    details,
    modelType: p.modelType as Product['modelType'],
    availableSizes: p.variants.map((v) => v.size),
    sizeStock,
    fabricSpec: p.fabricSpec ?? undefined,
    batchCode: p.batchCode ?? undefined,
  };
}
