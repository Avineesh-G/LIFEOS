import crypto from 'node:crypto';
import admin from 'firebase-admin';
import { chromium } from '@playwright/test';
import { computeMonthlyAnalytics } from '../shared/monthlyReport/aggregator.ts';
import {
  buildMonthWindowFromKey,
  getPreviousCompletedMonthWindow,
  getZonedYmdParts,
} from '../shared/monthlyReport/dateWindow.ts';
import type { AppData } from '../src/types.ts';
import { sendMonthlyReportEmail } from './mailer.ts';
import { renderMonthlyReportPdfBuffer } from './pdfRenderer.ts';
import { buildUnsubscribeUrl } from './unsubscribeToken.ts';

interface CliArgs {
  dryRun: boolean;
  monthOverride: string | null;
  forceDay: boolean;
  targetUid: string | null;
}

function parseCliArgs(argv: string[]): CliArgs {
  let dryRun = process.env.DRY_RUN === 'true';
  let monthOverride: string | null = process.env.TARGET_MONTH || null;
  let forceDay = process.env.FORCE_DAY === 'true';
  let targetUid: string | null = process.env.TARGET_UID || null;

  for (const arg of argv) {
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--force-day') forceDay = true;
    else if (arg.startsWith('--month=')) monthOverride = arg.slice('--month='.length).trim();
    else if (arg.startsWith('--uid=')) targetUid = arg.slice('--uid='.length).trim();
  }

  return { dryRun, monthOverride, forceDay, targetUid };
}

function initFirebaseAdmin(): void {
  if (admin.apps.length > 0) return;

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON environment variable is required.');
  }

  const parsed = JSON.parse(rawJson);
  admin.initializeApp({
    credential: admin.credential.cert(parsed),
  });
}

function sha256Short(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const now = new Date();
  const istParts = getZonedYmdParts(now, 'Asia/Kolkata');

  if (!args.forceDay && !args.dryRun && istParts.day !== 1) {
    console.log(
      `[MonthlyReport] Today in Asia/Kolkata is day ${istParts.day} (${istParts.year}-${istParts.month}-${istParts.day}). Automated dispatch only runs on day 1 of each month. Exiting cleanly.`
    );
    return;
  }

  const window = args.monthOverride
    ? buildMonthWindowFromKey(args.monthOverride)
    : getPreviousCompletedMonthWindow(now, 'Asia/Kolkata');

  console.log(
    `[MonthlyReport] Starting isolated dispatch for ${window.monthName} ${window.year} (${window.startDate} .. ${window.endDate}), dryRun=${args.dryRun}`
  );

  initFirebaseAdmin();
  const adminAuth = admin.auth();
  const firestore = admin.firestore();

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').trim();
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress =
    process.env.REPORT_FROM_EMAIL ||
    (gmailUser ? `LifeOS Reports <${gmailUser}>` : 'LifeOS Reports <reports@lifeos.app>');
  const replyToAddress = process.env.REPORT_REPLY_TO || gmailUser || fromAddress;
  const appOrigin =
    process.env.LIFEOS_PUBLIC_ORIGIN || 'https://lifeos-gujjeti-avineeshs-projects.vercel.app';
  const unsubSecret =
    process.env.REPORT_UNSUBSCRIBE_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'dev-secret';

  if (!args.dryRun && !(gmailUser && gmailAppPassword) && !resendApiKey) {
    throw new Error(
      'Configure either GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY when running live email dispatch.'
    );
  }

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  let scanned = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  try {
    let pageToken: string | undefined;

    do {
      const listResult = await adminAuth.listUsers(1000, pageToken);
      for (const userRecord of listResult.users) {
        if (args.targetUid && userRecord.uid !== args.targetUid) {
          continue;
        }
        scanned++;

        const uid = userRecord.uid;
        const email = (userRecord.email || '').trim().toLowerCase();
        const isGoogleProvider = userRecord.providerData?.some(
          (p) => p.providerId === 'google.com'
        );

        if (!email || !userRecord.emailVerified || (!email.endsWith('@gmail.com') && !isGoogleProvider)) {
          skipped++;
          continue;
        }

        // Process each user cleanly in isolated try/catch scope
        try {
          const userDocRef = firestore.doc(`users/${uid}`);
          const userSnap = await userDocRef.get();
          if (!userSnap.exists) {
            skipped++;
            continue;
          }

          const rawData = userSnap.data() as Partial<AppData>;
          if (rawData._ownerUid && rawData._ownerUid !== uid) {
            console.error(`[MonthlyReport] Security mismatch on uid=${uid}: _ownerUid differs. Skipping.`);
            failed++;
            continue;
          }

          const reportEnabled =
            rawData.settings?.monthlyReportEnabled !== false &&
            rawData.account?.monthlyReportEnabled !== false;
          if (!reportEnabled) {
            skipped++;
            continue;
          }

          // Idempotent delivery lock inside users/{uid}/monthlyReports/{yyyy-MM}
          const receiptRef = firestore.doc(`users/${uid}/monthlyReports/${window.monthKey}`);
          let claimed = false;

          if (!args.dryRun) {
            claimed = await firestore.runTransaction(async (tx) => {
              const receiptSnap = await tx.get(receiptRef);
              if (receiptSnap.exists) {
                const status = receiptSnap.data()?.status;
                if (status === 'sent' || status === 'processing') {
                  return false;
                }
              }
              tx.set(
                receiptRef,
                {
                  monthKey: window.monthKey,
                  status: 'processing',
                  claimedAt: new Date().toISOString(),
                },
                { merge: true }
              );
              return true;
            });

            if (!claimed) {
              skipped++;
              continue;
            }
          }

          const displayName =
            userRecord.displayName?.trim() ||
            rawData.account?.displayName?.trim() ||
            (rawData.profile as any)?.name?.trim() ||
            email.split('@')[0];

          const summary = computeMonthlyAnalytics(
            {
              uid,
              email,
              displayName,
              timezone: rawData.account?.timezone || 'Asia/Kolkata',
            },
            rawData as AppData,
            window,
            now
          );

          const { pdfBuffer } = await renderMonthlyReportPdfBuffer(summary, browser);
          const pdfSha256 = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
          const unsubUrl = buildUnsubscribeUrl(appOrigin, uid, unsubSecret);

          const mailResult = await sendMonthlyReportEmail({
            summary,
            pdfBuffer,
            unsubscribeUrl: unsubUrl,
            fromAddress,
            replyToAddress,
            gmailUser,
            gmailAppPassword,
            resendApiKey,
            dryRun: args.dryRun,
          });

          if (!args.dryRun) {
            await receiptRef.set(
              {
                monthKey: window.monthKey,
                status: 'sent',
                sentAt: new Date().toISOString(),
                messageId: mailResult.messageId,
                recipientEmailHash: sha256Short(email),
                attachmentFilename: summary.recipient.attachmentFilename,
                pdfSha256,
              },
              { merge: true }
            );
          }

          sent++;
          console.log(
            `[MonthlyReport] Processed uid=${uid.slice(0, 8)} (${mailResult.status}) file="${summary.recipient.attachmentFilename}" bytes=${pdfBuffer.length}`
          );

          // Gentle pacing between individual transactional API calls (250ms)
          if (!args.dryRun) {
            await sleep(250);
          }
        } catch (userErr: any) {
          failed++;
          console.error(
            `[MonthlyReport] Failed uid=${uid.slice(0, 8)}:`,
            userErr?.message || userErr
          );
          if (!args.dryRun) {
            await firestore
              .doc(`users/${uid}/monthlyReports/${window.monthKey}`)
              .set(
                {
                  monthKey: window.monthKey,
                  status: 'failed',
                  failedAt: new Date().toISOString(),
                  errorMessage: String(userErr?.message || userErr).slice(0, 300),
                },
                { merge: true }
              )
              .catch(() => {});
          }
        }
      }

      pageToken = listResult.pageToken;
    } while (pageToken);
  } finally {
    await browser.close();
  }

  console.log(
    `[MonthlyReport] Finished: scanned=${scanned}, sent=${sent}, skipped=${skipped}, failed=${failed}`
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('[MonthlyReport] Fatal dispatcher error:', err);
  process.exit(1);
});
