import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { approveReturnToVault } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export async function POST(
  _req: NextRequest,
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

    const result = await approveReturnToVault(context.params.id, user.id);
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
