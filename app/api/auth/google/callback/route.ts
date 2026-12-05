import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/server/prisma';
import { ensureSeeded } from '@/lib/server/seed';
import { signSessionToken, setSessionCookie } from '@/lib/server/auth';

export async function GET(req: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const storedState = cookies().get('ff_google_oauth_state')?.value;

  if (!code || !state || !storedState || state !== storedState) {
    return NextResponse.redirect(`${appUrl}/?auth_error=invalid_oauth_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_not_configured`);
  }

  try {
    await ensureSeeded();

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(`${appUrl}/?auth_error=oauth_token_failed`);
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userInfoRes.json();
    const email = String(profile?.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.redirect(`${appUrl}/?auth_error=oauth_no_email`);
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        googleId: String(profile.id || ''),
        name: String(profile.name || email.split('@')[0]),
      },
      create: {
        email,
        name: String(profile.name || email.split('@')[0]),
        googleId: String(profile.id || ''),
        role: 'SHOPPER',
        location: 'Indiranagar, Bengaluru',
        hub: 'Bengaluru Hub - Indiranagar',
      },
    });

    const token = signSessionToken(user.id, user.role);
    setSessionCookie(token);
    cookies().delete('ff_google_oauth_state');

    return NextResponse.redirect(`${appUrl}/`);
  } catch {
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_error`);
  }
}
