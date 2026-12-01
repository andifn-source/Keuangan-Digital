import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, verifySession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function getAuthenticatedUser() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  return verifySession(token);
}

export async function GET(request) {
  try {
    const user = getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ status: 'error', message: 'Sesi tidak valid. Silakan login kembali.' }, { status: 401 });
    }

    const gasUrl = process.env.GAS_API_URL;
    if (!gasUrl) {
      return NextResponse.json({ status: 'error', message: 'GAS_API_URL belum dikonfigurasi.' }, { status: 500 });
    }

    const incoming = new URL(request.url);
    const target = new URL(gasUrl);
    incoming.searchParams.forEach((value, key) => {
      target.searchParams.set(key, value);
    });
    if (process.env.GAS_API_SECRET) {
      target.searchParams.set('secret', process.env.GAS_API_SECRET);
    }

    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { status: 'error', message: 'Respons GAS bukan JSON valid. Pastikan deployment Web App diset "Siapa saja".' },
        { status: 502 }
      );
    }

    return NextResponse.json(json, { status: json.status === 'ok' ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: 'Gagal mengambil data dari Apps Script: ' + (err.message || err) },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const user = getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ status: 'error', message: 'Sesi tidak valid. Silakan login kembali.' }, { status: 401 });
    }

    const gasUrl = process.env.GAS_API_URL;
    if (!gasUrl) {
      return NextResponse.json({ status: 'error', message: 'GAS_API_URL belum dikonfigurasi.' }, { status: 500 });
    }

    const body = await request.json();

    // Isi actor (dicatat_oleh) otomatis dari sesi server yang terverifikasi (PRD 3.3)
    const forwardPayload = {
      ...body,
      actor: user.nama,
      secret: process.env.GAS_API_SECRET || '',
    };

    const res = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forwardPayload),
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { status: 'error', message: 'Respons GAS bukan JSON valid.' },
        { status: 502 }
      );
    }

    return NextResponse.json(json, { status: json.status === 'ok' ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: 'Gagal mengirim data ke Apps Script: ' + (err.message || err) },
      { status: 500 }
    );
  }
}
