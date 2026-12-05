import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

function verifyToken(token: string, secret: string): string | null {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof parsed?.uid === 'string' && parsed.uid ? parsed.uid : null;
  } catch {
    return null;
  }
}

async function getGoogleAccessToken(serviceAccountJson: string): Promise<{
  token: string;
  projectId: string;
}> {
  const sa = JSON.parse(serviceAccountJson);
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');

  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${header}.${claims}`);
  const signature = sign.sign(sa.private_key, 'base64url');
  const assertion = `${header}.${claims}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    throw new Error(`OAuth token exchange failed (${tokenRes.status})`);
  }
  const tokenData = (await tokenRes.json()) as { access_token: string };
  return { token: tokenData.access_token, projectId: sa.project_id || 'lifeos-f4de3' };
}

async function disableMonthlyReportForUid(uid: string, serviceAccountJson: string): Promise<void> {
  const { token, projectId } = await getGoogleAccessToken(serviceAccountJson);
  const patchUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}` +
    `?updateMask.fieldPaths=account.monthlyReportEnabled&updateMask.fieldPaths=settings.monthlyReportEnabled`;

  const res = await fetch(patchUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        account: {
          mapValue: {
            fields: {
              monthlyReportEnabled: { booleanValue: false },
            },
          },
        },
        settings: {
          mapValue: {
            fields: {
              monthlyReportEnabled: { booleanValue: false },
            },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore preference update failed (${res.status}): ${errText}`);
  }
}

function renderHtmlPage(title: string, message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;min-height:100vh;background:#000000;color:#FFFFFF;font-family:'Google Sans Flex',sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;">
  <div style="max-width:440px;width:100%;border-radius:24px;padding:28px;background:linear-gradient(145deg,rgba(201,97,128,0.14) 0%,#140D11 100%);text-align:center;">
    <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#E28BA4;">LifeOS Preferences</p>
    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:700;color:#FFFFFF;">${title}</h1>
    <p style="margin:0 0 20px 0;font-size:13.5px;line-height:1.6;color:#D8C9CE;">${message}</p>
    <a href="/" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#B54B6B;color:#FFFFFF;font-size:13px;font-weight:600;text-decoration:none;">Return to LifeOS</a>
  </div>
</body>
</html>`;
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]>; method?: string },
  res: ServerResponse
) {
  try {
    const reqUrl = new URL(req.url || '/', 'https://localhost');
    const tokenParam = reqUrl.searchParams.get('token') || '';
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
    const secret = process.env.REPORT_UNSUBSCRIBE_SECRET || serviceAccountJson;

    const uid = verifyToken(tokenParam, secret);
    if (!uid || !serviceAccountJson) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        renderHtmlPage(
          'Invalid Preference Link',
          'This monthly report preference link is invalid or expired. You can manage monthly email settings directly inside the LifeOS app under Settings.'
        )
      );
      return;
    }

    await disableMonthlyReportForUid(uid, serviceAccountJson);

    if (req.method === 'POST') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, monthlyReportEnabled: false }));
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      renderHtmlPage(
        'Monthly Analytics Emails Turned Off',
        'You have been unsubscribed from automated LifeOS end-of-month analytics reports. You can re-enable them anytime inside Settings > Monthly Analytics Email.'
      )
    );
  } catch (err: any) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      renderHtmlPage(
        'Unable to Update Preference',
        'A temporary server error occurred. Please try again or toggle End-of-Month PDF Report inside LifeOS Settings.'
      )
    );
  }
}

