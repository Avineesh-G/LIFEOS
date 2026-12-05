import crypto from 'node:crypto';

export function signUnsubscribeToken(uid: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ uid }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded && typeof decoded.uid === 'string' && decoded.uid.length > 0) {
      return decoded.uid;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildUnsubscribeUrl(baseOrigin: string, uid: string, secret: string): string {
  const cleanOrigin = (baseOrigin || 'https://lifeos-gujjeti-avineeshs-projects.vercel.app').replace(/\/+$/, '');
  const token = signUnsubscribeToken(uid, secret);
  return `${cleanOrigin}/api/unsubscribe?token=${encodeURIComponent(token)}`;
}

