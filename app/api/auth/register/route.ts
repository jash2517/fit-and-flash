import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { hashPassword, signSessionToken, setSessionCookie } from '@/lib/server/auth';
import { jsonError } from '@/lib/server/http';

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const name = String(body?.name || '').trim();
    const hub = String(body?.hub || 'Bengaluru Hub - Indiranagar').trim();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: { code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' } },
        { status: 422 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters.' } },
        { status: 422 }
      );
    }
    if (!name) {
      return NextResponse.json(
        { error: { code: 'INVALID_NAME', message: 'Please enter your name.' } },
        { status: 422 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        email,
        name,
        role: 'SHOPPER',
        passwordHash: hashPassword(password),
        location: hub.includes('Mumbai') ? 'Bandra West, Mumbai' : hub.includes('Delhi') ? 'Hauz Khas, Delhi NCR' : 'Indiranagar, Bengaluru',
        hub,
      },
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

    const token = signSessionToken(user.id, user.role);
    setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
