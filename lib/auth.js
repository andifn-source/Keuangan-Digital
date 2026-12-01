import crypto from 'crypto';

export const SESSION_COOKIE_NAME = 'kd_session';

function getSecret() {
  return process.env.SESSION_SECRET || process.env.GAS_API_SECRET || 'keuangan-digital-dev-secret-change-me';
}

export function signSession(userObj) {
  const payload = Buffer.from(JSON.stringify({
    ...userObj,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 hari
  })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
