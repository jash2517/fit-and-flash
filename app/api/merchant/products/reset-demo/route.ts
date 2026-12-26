import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { resetDemoInventory } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== 'MERCHANT') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Merchant role required.' } },
        { status: 403 }
      );
    }

    const result = await resetDemoInventory(user.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return jsonError(err);
  }
}
