import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { submitReturnScan } from '@/lib/server/commerce';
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
    const rfidTag = String(body?.rfidTag || '');
    const condition = body?.condition ? String(body.condition) : undefined;

    const returnRequest = await submitReturnScan({
      orderId: context.params.id,
      userId: user.id,
      userLabel: user.name,
      rfidTag,
      condition,
    });

    return NextResponse.json({ returnRequest }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
