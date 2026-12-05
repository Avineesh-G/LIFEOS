import fs from 'node:fs';
import path from 'node:path';
import {
  renderMonthlyAnalyticsEmail,
  validateEmailDeliverability,
} from '../shared/monthlyReport/emailTemplate.ts';
import type { MonthlyAnalyticsSummary } from '../shared/monthlyReport/types.ts';

export interface SendReportMailParams {
  summary: MonthlyAnalyticsSummary;
  pdfBuffer: Buffer;
  unsubscribeUrl: string;
  fromAddress: string;
  replyToAddress?: string;
  gmailUser?: string;
  gmailAppPassword?: string;
  resendApiKey?: string;
  dryRun?: boolean;
}

export interface SendReportMailResult {
  status: 'sent' | 'dry_run';
  provider: 'gmail' | 'resend' | 'dry_run';
  messageId: string;
  subject: string;
}

function loadAppLogoPngBase64(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'public/icon-192.png'),
    path.resolve(process.cwd(), 'shared/monthlyReport/assets/icon-192.png'),
    path.resolve(process.cwd(), 'public/apple-touch-icon.png'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p).toString('base64');
      }
    } catch {
      // Ignore read errors cleanly
    }
  }
  return null;
}

export async function sendMonthlyReportEmail(
  params: SendReportMailParams
): Promise<SendReportMailResult> {
  const {
    summary,
    pdfBuffer,
    unsubscribeUrl,
    fromAddress,
    replyToAddress,
    gmailUser,
    gmailAppPassword,
    resendApiKey,
    dryRun,
  } = params;

  const rendered = renderMonthlyAnalyticsEmail(summary, {
    unsubscribeUrl,
    logoCid: 'lifeos-logo',
  });

  const deliverability = validateEmailDeliverability(rendered);
  if (!deliverability.valid) {
    throw new Error(
      `Email failed anti-spam / emoji deliverability guard: ${deliverability.issues.join(' | ')}`
    );
  }

  if (dryRun || ((!gmailUser || !gmailAppPassword) && !resendApiKey)) {
    return {
      status: 'dry_run',
      provider: 'dry_run',
      messageId: `dryrun_${summary.window.monthKey}_${summary.recipient.uid.slice(0, 8)}`,
      subject: rendered.subject,
    };
  }

  const logoBase64 = loadAppLogoPngBase64();
  const headers: Record<string, string> = {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    'X-Entity-Ref-ID': `lifeos-${summary.window.monthKey}-${summary.recipient.uid.slice(0, 8)}`,
  };

  // Primary Path 1: Authenticated Gmail SMTP (sends directly from user's configured Gmail ID)
  if (gmailUser && gmailAppPassword) {
    const nodemailerMod = await import('nodemailer');
    const nodemailer = nodemailerMod.default || nodemailerMod;
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ''),
      },
    });

    const attachments: Array<Record<string, unknown>> = [
      {
        filename: summary.recipient.attachmentFilename,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ];

    if (logoBase64) {
      attachments.push({
        filename: 'lifeos-logo.png',
        content: Buffer.from(logoBase64, 'base64'),
        contentType: 'image/png',
        cid: 'lifeos-logo',
      });
    }

    const senderHeader = fromAddress.includes('@')
      ? fromAddress
      : `LifeOS Reports <${gmailUser}>`;

    const info = await transporter.sendMail({
      from: senderHeader,
      to: summary.recipient.email,
      replyTo: replyToAddress || gmailUser,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers,
      attachments,
    });

    return {
      status: 'sent',
      provider: 'gmail',
      messageId: info?.messageId || `gmail_${Date.now()}`,
      subject: rendered.subject,
    };
  }

  // Fallback Path 2: Resend Verified Custom Domain API
  const attachments: Array<{
    filename: string;
    content: string;
    content_type?: string;
    content_id?: string;
  }> = [
    {
      filename: summary.recipient.attachmentFilename,
      content: pdfBuffer.toString('base64'),
      content_type: 'application/pdf',
    },
  ];

  if (logoBase64) {
    attachments.push({
      filename: 'lifeos-logo.png',
      content: logoBase64,
      content_type: 'image/png',
      content_id: 'lifeos-logo',
    });
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [summary.recipient.email],
      reply_to: replyToAddress || fromAddress,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers,
      attachments,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Resend API error ${response.status}: ${errText.slice(0, 300)}`);
  }

  const payload = (await response.json()) as { id?: string };
  return {
    status: 'sent',
    provider: 'resend',
    messageId: payload?.id || `resend_${Date.now()}`,
    subject: rendered.subject,
  };
}
