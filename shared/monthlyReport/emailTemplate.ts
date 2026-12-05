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
  const { recipient, window: win, gym, nutrition, diet, tasks, laundry, overallActiveDays } = summary;
  const firstName = recipient.displayName.split(/\s+/)[0] || recipient.displayName;
  const logoCid = options.logoCid || 'lifeos-logo';

  const subject = `${firstName}, your ${win.monthName} ${win.year} LifeOS analytics report`;

  const text = [
    `Hello ${firstName},`,
    '',
    `Your ${win.monthName} ${win.year} tracking period (${win.startDate} to ${win.endDate}) has ended. We are sending this automated report at the start of ${win.nextMonthName} so you can review last month's patterns before setting priorities for ${win.nextMonthName} ${win.nextMonthYear}.`,
    '',
    `Attached Document: ${recipient.attachmentFilename}`,
    '',
    `What is included inside your attached PDF report:`,
    `- Overview: ${overallActiveDays} active days out of ${win.totalDays} (${summary.overallActivePct}% consistency).`,
    `- Gym: ${gym.sessionsCompleted} workouts (${gym.adherencePct}% adherence, ${gym.totalTonnageKg.toLocaleString()} kg volume).`,
    `- Nutrition: ${nutrition.daysLogged} logged days (avg ${nutrition.avgDailyCalories} kcal, ${nutrition.avgDailyProteinG}g protein/day).`,
    `- Diet Habits: Meal-slot breakdown (${diet.messPreference} preference, ${diet.extraCalorieSharePct}% extra food share).`,
    `- To-Do Lists: ${tasks.completedCount} of ${tasks.totalTasks} tasks closed (${tasks.completionRatePct}%).`,
    `- Laundry: ${laundry.totalBatches} batch(es), ${laundry.totalClothes} garments washed.`,
    `- Month-Ahead Reflection: Highlights of what worked well, items to reconsider for ${win.nextMonthName}, and concrete next-month targets.`,
    '',
    `About LifeOS`,
    `LifeOS is your private personal workspace designed to unify training logs, campus nutrition, daily tasks, and routines into clear habits over time.`,
    '',
    `This automated report was prepared exclusively for ${recipient.email}.`,
    `To turn off monthly summary emails, update your preference in Settings -> Monthly Analytics Email or visit: ${options.unsubscribeUrl}`,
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
<body style="margin:0;padding:0;background-color:#F6F1F3;color:#1D1418;font-family:'Google Sans Flex','Google Sans',Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F6F1F3;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #EAE0E4;">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#9E3E5B 0%,#C96180 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 28px 20px 28px;">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#9E3E5B;">
                ${escapeHtml(win.monthName)} ${win.year} Monthly Report
              </p>
              <h1 style="margin:0 0 18px 0;font-size:21px;font-weight:700;line-height:1.3;color:#1A1115;">
                Hello ${escapeHtml(firstName)},
              </h1>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#34262C;">
                Now that <strong>${escapeHtml(win.monthName)} ${win.year}</strong> has concluded, we prepared your personal monthly analytics report covering all activity you recorded in LifeOS from <strong>${escapeHtml(win.startDate)}</strong> to <strong>${escapeHtml(win.endDate)}</strong>.
              </p>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.65;color:#34262C;">
                This summary is delivered automatically at the beginning of ${escapeHtml(win.nextMonthName)} so you have an objective record of your training, nutrition, eating routines, tasks, and recommendations before planning the weeks ahead.
              </p>

              <!-- Attached PDF Callout -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF3F6;border-radius:12px;border:1px solid #EBDCE1;margin-bottom:22px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#9E3E5B;">
                      Attached PDF Report
                    </p>
                    <p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#1A1115;">
                      ${escapeHtml(recipient.attachmentFilename)}
                    </p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13px;line-height:1.55;color:#3E2F36;">
                      <tr><td style="padding:3px 0;"><strong>Gym:</strong> ${gym.sessionsCompleted} completed workouts (${gym.adherencePct}% adherence, ${gym.totalTonnageKg.toLocaleString()} kg volume)</td></tr>
                      <tr><td style="padding:3px 0;"><strong>Nutrition:</strong> ${nutrition.daysLogged} logged days (avg ${nutrition.avgDailyCalories} kcal, ${nutrition.avgDailyProteinG}g protein/day)</td></tr>
                      <tr><td style="padding:3px 0;"><strong>Diet Habits:</strong> ${escapeHtml(diet.messPreference)} mess profile, meal-slot skips &amp; top consumed foods</td></tr>
                      <tr><td style="padding:3px 0;"><strong>To-Do Lists:</strong> ${tasks.completedCount} of ${tasks.totalTasks} tasks closed (${tasks.completionRatePct}% completion)</td></tr>
                      <tr><td style="padding:3px 0;"><strong>Laundry &amp; Guidance:</strong> ${laundry.totalBatches} batches (${laundry.totalClothes} garments) and ${escapeHtml(win.nextMonthName)} recommendations</td></tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13.5px;line-height:1.6;color:#4C3C43;">
                Please open the attached PDF at your convenience to review the full breakdown and the final recommendations section for ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear}.
              </p>
            </td>
          </tr>

          <!-- Footer with Small App Logo & Application Purpose -->
          <tr>
            <td style="padding:18px 28px 24px 28px;border-top:1px solid #EFE6EA;background-color:#FCFAFB;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="40" valign="top" style="padding-right:12px;">
                    <img src="cid:${escapeHtml(logoCid)}" alt="LifeOS" width="32" height="32" style="display:block;width:32px;height:32px;border-radius:8px;" />
                  </td>
                  <td valign="top">
                    <p style="margin:0 0 4px 0;font-size:13px;font-weight:700;color:#1A1115;">LifeOS</p>
                    <p style="margin:0 0 10px 0;font-size:12px;line-height:1.55;color:#5D4D54;">
                      LifeOS brings together your workouts, nutrition tracking, daily task execution, and personal routines in one private workspace so you can review clear monthly evidence and keep improving consistently.
                    </p>
                    <p style="margin:0;font-size:11px;line-height:1.5;color:#7D6B73;">
                      Prepared exclusively for ${escapeHtml(recipient.email)}. You can turn off automatic month-end reports anytime inside LifeOS Settings or <a href="${escapeHtml(options.unsubscribeUrl)}" style="color:#9E3E5B;text-decoration:underline;">unsubscribe here</a>.
                    </p>
                  </td>
                </tr>
              </table>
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
