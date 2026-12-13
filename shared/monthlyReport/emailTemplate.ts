import type { MonthlyAnalyticsSummary } from './types.ts';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

// High-risk promotional spam trigger phrases intentionally forbidden in inbox-bound LifeOS reports
const FORBIDDEN_SPAM_PHRASES = [
  'act now',
  'buy now',
  'click here',
  'congratulations',
  'free offer',
  'limited time',
  'winner',
  'guaranteed',
  'urgent action',
  '100% free',
];

export interface RenderedMonthlyEmail {
  subject: string;
  html: string;
  text: string;
}

export function validateEmailDeliverability(email: RenderedMonthlyEmail): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const combined = `${email.subject}\n${email.text}\n${email.html}`;

  if (EMOJI_PATTERN.test(combined)) {
    issues.push('Email contains Unicode emoji characters, which violate design policy.');
  }
  if (/!{2,}/.test(combined) || (email.subject.match(/!/g) || []).length > 0) {
    issues.push('Subject or body contains exclamation-mark trigger patterns.');
  }
  const lower = `${email.subject}\n${email.text}`.toLowerCase();
  for (const phrase of FORBIDDEN_SPAM_PHRASES) {
    if (lower.includes(phrase)) {
      issues.push(`Email contains spam-trigger phrase "${phrase}".`);
    }
  }
  if (!email.text || email.text.trim().length < 120) {
    issues.push('Plain-text alternative body is missing or too short.');
  }

  return { valid: issues.length === 0, issues };
}

export function renderMonthlyAnalyticsEmail(
  summary: MonthlyAnalyticsSummary,
  options: {
    unsubscribeUrl: string;
    logoCid?: string;
  }
): RenderedMonthlyEmail {
  const { recipient, window: win, gym, nutrition, tasks, laundry, overallActiveDays } = summary;
  const firstName = recipient.displayName.split(/\s+/)[0] || recipient.displayName;
  const logoCid = options.logoCid || 'lifeos-logo';

  const subject = `LifeOS ${win.monthName} ${win.year} Performance Report — ${firstName}`;
  const nutritionStat = nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories.toLocaleString()} kcal · ${nutrition.avgDailyProteinG}g P` : 'No logs recorded';

  const text = [
    `Dear ${firstName},`,
    '',
    `Attached is your LifeOS analytics report for ${win.monthName} ${win.year} (${win.startDate} to ${win.endDate}).`,
    '',
    `Period Summary:`,
    `- Active Consistency: ${overallActiveDays} of ${win.totalDays} days (${summary.overallActivePct}%)`,
    `- Gym Adherence: ${gym.adherencePct}% (${gym.sessionsCompleted} workouts · ${gym.totalTonnageKg.toLocaleString()} kg)`,
    `- Daily Nutrition: ${nutritionStat} (${nutrition.daysLogged} days logged)`,
    `- Task Completion: ${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks} closed)`,
    `- Laundry Batches: ${laundry.totalBatches} (${laundry.totalClothes} garments)`,
    '',
    `Attached Document: ${recipient.attachmentFilename}`,
    `Full training progression, meal-slot habits, and calibrated targets for ${win.nextMonthName} ${win.nextMonthYear} are enclosed in the PDF.`,
    '',
    `Sent automatically for ${recipient.email}. Manage delivery in LifeOS Settings or unsubscribe: ${options.unsubscribeUrl}`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(subject)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;color:#0F172A;font-family:'Google Sans Flex','Google Sans',Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F1F5F9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;">
          <!-- Obsidian Navy Top Masthead -->
          <tr>
            <td style="background-color:#0F172A;padding:20px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="44" valign="middle" style="padding-right:12px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFFFF;border-radius:9px;">
                      <tr>
                        <td style="padding:4px;">
                          <img src="cid:${escapeHtml(logoCid)}" alt="LifeOS" width="26" height="26" style="display:block;width:26px;height:26px;border-radius:5px;" />
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td valign="middle">
                    <p style="margin:0 0 2px 0;font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#60A5FA;">
                      LifeOS · Executive Brief
                    </p>
                    <p style="margin:0;font-size:16px;font-weight:700;line-height:1.25;color:#F8FAFC;">
                      ${escapeHtml(win.monthName)} ${win.year} Performance Report
                    </p>
                  </td>
                  <td align="right" valign="middle" style="white-space:nowrap;">
                    <p style="margin:0;font-size:11px;font-weight:600;color:#94A3B8;">
                      ${escapeHtml(win.startDate)} – ${escapeHtml(win.endDate)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:24px 26px 22px 26px;">
              <p style="margin:0 0 8px 0;font-size:16px;font-weight:700;color:#0F172A;">
                Dear ${escapeHtml(firstName)},
              </p>
              <p style="margin:0 0 20px 0;font-size:13.5px;line-height:1.6;color:#334155;">
                Your structured performance summary for <strong>${escapeHtml(win.monthName)} ${win.year}</strong> is ready. Review key highlights below and open the attached dossier for full charts and <strong>${escapeHtml(win.nextMonthName)}</strong> targets.
              </p>

              <!-- 2x2 KPI Scorecard -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:18px;">
                <tr>
                  <td width="49%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;">
                    <p style="margin:0 0 4px 0;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748B;">Active Consistency</p>
                    <p style="margin:0 0 2px 0;font-size:18px;font-weight:700;color:#0F172A;">${overallActiveDays} / ${win.totalDays} days</p>
                    <p style="margin:0;font-size:11.5px;font-weight:600;color:#2563EB;">${summary.overallActivePct}% monthly presence</p>
                  </td>
                  <td width="2%" style="font-size:0;line-height:0;">&nbsp;</td>
                  <td width="49%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;">
                    <p style="margin:0 0 4px 0;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748B;">Gym Adherence</p>
                    <p style="margin:0 0 2px 0;font-size:18px;font-weight:700;color:#0F172A;">${gym.adherencePct}%</p>
                    <p style="margin:0;font-size:11.5px;font-weight:600;color:#059669;">${gym.sessionsCompleted} workouts · ${gym.totalTonnageKg.toLocaleString()} kg</p>
                  </td>
                </tr>
                <tr><td colspan="3" style="height:8px;font-size:0;line-height:0;">&nbsp;</td></tr>
                <tr>
                  <td width="49%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;">
                    <p style="margin:0 0 4px 0;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748B;">Daily Nutrition Avg</p>
                    <p style="margin:0 0 2px 0;font-size:18px;font-weight:700;color:#0F172A;">${nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories.toLocaleString()} kcal` : 'No logs'}</p>
                    <p style="margin:0;font-size:11.5px;font-weight:600;color:#2563EB;">${nutrition.avgDailyProteinG}g protein/day · ${nutrition.daysLogged}d</p>
                  </td>
                  <td width="2%" style="font-size:0;line-height:0;">&nbsp;</td>
                  <td width="49%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;">
                    <p style="margin:0 0 4px 0;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748B;">Task Closure</p>
                    <p style="margin:0 0 2px 0;font-size:18px;font-weight:700;color:#0F172A;">${tasks.completionRatePct}%</p>
                    <p style="margin:0;font-size:11.5px;font-weight:600;color:#059669;">${tasks.completedCount} of ${tasks.totalTasks} closed · ${laundry.totalBatches} laundry</p>
                  </td>
                </tr>
              </table>

              <!-- Compact Attached Document Strip -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
                <tr>
                  <td style="padding:13px 16px;">
                    <p style="margin:0 0 3px 0;font-size:10px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:#2563EB;">
                      Enclosed Report Dossier (PDF)
                    </p>
                    <p style="margin:0 0 4px 0;font-size:13.5px;font-weight:700;color:#0F172A;">
                      ${escapeHtml(recipient.attachmentFilename)}
                    </p>
                    <p style="margin:0;font-size:12px;line-height:1.5;color:#475569;">
                      Contains your engagement heatmap, lift 1RM deltas, meal-slot habits, task completion breakdown, and ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear} targets.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Formal Minimal Footer -->
          <tr>
            <td style="padding:14px 26px 18px 26px;border-top:1px solid #E2E8F0;background-color:#F8FAFC;">
              <p style="margin:0 0 4px 0;font-size:11.5px;line-height:1.5;color:#475569;">
                Prepared privately by <strong>LifeOS</strong> for ${escapeHtml(recipient.email)}.
              </p>
              <p style="margin:0;font-size:11px;line-height:1.45;color:#64748B;">
                Disable month-end reports anytime inside LifeOS Settings or <a href="${escapeHtml(options.unsubscribeUrl)}" style="color:#2563EB;text-decoration:underline;">unsubscribe here</a>.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}
