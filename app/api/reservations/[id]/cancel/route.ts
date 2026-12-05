import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { cancelReservation } from '@/lib/server/commerce';
import { jsonError } from '@/lib/server/http';

export async function POST(
  _req: NextRequest,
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

    const result = await cancelReservation(context.params.id, user.id);
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
