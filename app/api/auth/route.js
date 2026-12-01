import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, signSession, verifySession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const user = verifySession(token);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    user: { id: user.id, email: user.email, nama: user.nama, no_wa: user.no_wa || '' },
  });
}

export async function POST(request) {
  try {
    const gasUrl = process.env.GAS_API_URL;
    if (!gasUrl) {
      return NextResponse.json(
        { status: 'error', message: 'GAS_API_URL belum diatur di Environment Variables Vercel / .env.local.' },
        { status: 500 }
      );
    }

    const { email, pin } = await request.json();
    const res = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'login',
        secret: process.env.GAS_API_SECRET || '',
        email,
        pin,
      }),
    });

    const data = await res.json();
    if (data.status !== 'ok' || !data.user) {
      return NextResponse.json(
        { status: 'error', message: data.message || 'Akses ditolak.' },
        { status: 401 }
      );
    }

    const token = signSession(data.user);
    const response = NextResponse.json({ status: 'ok', user: data.user });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: 'Gagal terhubung ke server Apps Script: ' + (err.message || err) },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ status: 'ok' });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
