import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { getSessionUser, signSessionToken, setSessionCookie } from '@/lib/server/auth';
import { jsonError } from '@/lib/server/http';

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    const googleConfigured = Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    );
    return NextResponse.json({ user, googleConfigured });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const persona = body?.demoPersona as string | undefined;

    if (!persona || !['shopper-a', 'shopper-b', 'merchant'].includes(persona)) {
      return NextResponse.json(
        { error: { code: 'INVALID_PERSONA', message: 'Invalid demo persona.' } },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { demoPersona: persona },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        demoPersona: true,
        location: true,
        hub: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Demo user not found.' } },
        { status: 404 }
      );
    }

    const token = signSessionToken(user.id, user.role);
    setSessionCookie(token);

    return NextResponse.json({ user });
  } catch (err) {
    return jsonError(err);
  }
}
