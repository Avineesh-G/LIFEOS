import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { computeMonthlyAnalytics } from '../shared/monthlyReport/aggregator.ts';
import { getPreviousCompletedMonthWindow } from '../shared/monthlyReport/dateWindow.ts';
import { renderMonthlyReportPdfKitBuffer } from '../shared/monthlyReport/pdfKitRenderer.ts';
import { sendMonthlyReportEmail } from '../report-worker/mailer.ts';
import { buildUnsubscribeUrl } from '../report-worker/unsubscribeToken.ts';
import type { AppData } from '../src/types.ts';
import {
  getGoogleAccessToken,
  readFirestoreDocument,
  verifyFirebaseIdToken,
  writeFirestoreDocument,
} from './_firebaseRest.ts';

const ALLOWED_ORIGINS = new Set([
  'https://lifeos-gujjeti-avineeshs-projects.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://localhost:4173',
]);

function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = String(req.headers.origin || '');
  if (ALLOWED_ORIGINS.has(origin) || origin.startsWith('http://127.0.0.1:')) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://lifeos-gujjeti-avineeshs-projects.vercel.app');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      sendJson(res, 401, { ok: false, error: 'Missing authentication token.' });
      return;
    }

    const tokenInfo = await verifyFirebaseIdToken(idToken);
    if (!tokenInfo.email || !tokenInfo.emailVerified) {
      sendJson(res, 403, { ok: false, error: 'A verified Google / Gmail account is required.' });
      return;
    }

    const readCleanEnv = (...names: string[]): string => {
      for (const name of names) {
        const raw = (process.env[name] || '').trim().replace(/^["']|["']$/g, '').trim();
        if (raw) return raw;
      }
      return '';
    };

    const serviceAccountJson = readCleanEnv('FIREBASE_SERVICE_ACCOUNT_JSON');
    const gmailUser = readCleanEnv('GMAIL_USER', 'MAIL_USER', 'SMTP_USER');
    const gmailAppPassword = readCleanEnv('GMAIL_APP_PASSWORD', 'GMAIL_PASS', 'SMTP_PASS');
    const resendApiKey = readCleanEnv('RESEND_API_KEY');

    if (!serviceAccountJson) {
      sendJson(res, 503, {
        ok: false,
        error: 'Missing FIREBASE_SERVICE_ACCOUNT_JSON in Vercel Environment Variables (Production). Add it and redeploy.',
      });
      return;
    }
    if (!(gmailUser && gmailAppPassword) && !resendApiKey) {
      const missing: string[] = [];
      if (!gmailUser) missing.push('GMAIL_USER');
      if (!gmailAppPassword) missing.push('GMAIL_APP_PASSWORD');
      sendJson(res, 503, {
        ok: false,
        error: `Missing ${missing.join(' & ')} in the active Vercel Production deployment. Save both under Vercel -> Project Settings -> Environment Variables (Production) and trigger a Redeploy.`,
      });
      return;
    }

    const { token: fsToken, projectId } = await getGoogleAccessToken(serviceAccountJson);
    const fetchedUserDoc = await readFirestoreDocument(projectId, fsToken, `users/${tokenInfo.uid}`);

    if (fetchedUserDoc?._ownerUid && fetchedUserDoc._ownerUid !== tokenInfo.uid) {
      sendJson(res, 403, { ok: false, error: 'Tenant ownership check failed.' });
      return;
    }

    const rawUserDoc: Record<string, any> = fetchedUserDoc || {
      account: {
        email: tokenInfo.email,
        displayName: tokenInfo.displayName || tokenInfo.email.split('@')[0],
        timezone: 'Asia/Kolkata',
      },
    };

    const userTimezone = String(rawUserDoc.account?.timezone || 'Asia/Kolkata');
    const win = getPreviousCompletedMonthWindow(new Date(), userTimezone);

    // 3-minute per-user cooldown guard on manual on-demand sends
    const manualReceiptPath = `users/${tokenInfo.uid}/monthlyReports/manual_${win.monthKey}`;
    const existingReceipt = await readFirestoreDocument(projectId, fsToken, manualReceiptPath);
    if (existingReceipt?.sentAt) {
      const elapsedMs = Date.now() - new Date(String(existingReceipt.sentAt)).getTime();
      if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 3 * 60 * 1000) {
        const waitSec = Math.ceil((3 * 60 * 1000 - elapsedMs) / 1000);
        sendJson(res, 429, {
          ok: false,
          error: `Report already sent just now. Please wait ${waitSec}s before requesting another copy.`,
        });
        return;
      }
    }

    const displayName =
      tokenInfo.displayName ||
      String(rawUserDoc.account?.displayName || '').trim() ||
      String(rawUserDoc.profile?.name || '').trim() ||
      tokenInfo.email.split('@')[0];

    const summary = computeMonthlyAnalytics(
      {
        uid: tokenInfo.uid,
        email: tokenInfo.email,
        displayName,
        timezone: userTimezone,
      },
      rawUserDoc as AppData,
      win,
      new Date()
    );

    const { pdfBuffer } = await renderMonthlyReportPdfKitBuffer(summary);
    const pdfSha256 = crypto.createHash('sha256').update(pdfBuffer).digest('hex');

    const appOrigin =
      process.env.LIFEOS_PUBLIC_ORIGIN || 'https://lifeos-gujjeti-avineeshs-projects.vercel.app';
    const unsubSecret = process.env.REPORT_UNSUBSCRIBE_SECRET || serviceAccountJson;
    const unsubUrl = buildUnsubscribeUrl(appOrigin, tokenInfo.uid, unsubSecret);

    const fromAddress =
      process.env.REPORT_FROM_EMAIL ||
      (gmailUser ? `LifeOS Reports <${gmailUser}>` : 'LifeOS Reports <reports@lifeos.app>');
    const replyToAddress = process.env.REPORT_REPLY_TO || gmailUser || fromAddress;

    const mailResult = await sendMonthlyReportEmail({
      summary,
      pdfBuffer,
      unsubscribeUrl: unsubUrl,
      fromAddress,
      replyToAddress,
      gmailUser,
      gmailAppPassword,
      resendApiKey,
      dryRun: false,
    });

    await writeFirestoreDocument(projectId, fsToken, manualReceiptPath, {
      monthKey: win.monthKey,
      trigger: 'manual_settings',
      status: 'sent',
      sentAt: new Date().toISOString(),
      messageId: mailResult.messageId,
      attachmentFilename: summary.recipient.attachmentFilename,
      pdfSha256,
    });

    sendJson(res, 200, {
      ok: true,
      monthKey: win.monthKey,
      monthName: win.monthName,
      year: win.year,
      attachmentFilename: summary.recipient.attachmentFilename,
      recipientEmail: tokenInfo.email,
      messageId: mailResult.messageId,
    });
  } catch (err: any) {
    console.error('[send-previous-report] Error:', err?.message || err);
    sendJson(res, 500, {
      ok: false,
      error: err?.message || 'Unable to generate and send previous month report.',
    });
  }
}

