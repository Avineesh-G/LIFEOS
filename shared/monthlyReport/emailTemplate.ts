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
  const { recipient, window: win, weight, gym, nutrition, tasks, laundry, overallActiveDays, recommendations } = summary;
  const firstName = recipient.displayName.split(/\s+/)[0] || recipient.displayName;
  const logoCid = options.logoCid || 'lifeos-logo';

  const topStrength = recommendations.strengths[0];
  const topFocus = recommendations.thinkAgain[0];

  const startDay = win.startDate.slice(8, 10);
  const endDay = win.endDate.slice(8, 10);
  const compactPeriod = `${startDay}–${endDay} ${win.shortMonthName.toUpperCase()} ${win.year}`;

  const subject = `LifeOS ${win.monthName} ${win.year} Performance Report — ${firstName}`;
  const nutritionStat =
    nutrition.daysLogged > 0
      ? `${nutrition.avgDailyCalories.toLocaleString()} kcal · ${nutrition.avgDailyProteinG}g protein`
      : 'No logs recorded';
  const weightStat =
    weight.endWeightKg !== null
      ? `${weight.endWeightKg} kg${weight.deltaKg !== null ? ` (${weight.deltaKg > 0 ? '+' : ''}${weight.deltaKg} kg)` : ''}`
      : 'No logs recorded';

  const text = [
    `Dear ${firstName},`,
    '',
    `Your LifeOS monthly analytics dossier for ${win.monthName} ${win.year} (${startDay}–${endDay} ${win.shortMonthName} ${win.year}) is attached.`,
    '',
    `Period Summary:`,
    `- Active Consistency: ${overallActiveDays} of ${win.totalDays} days (${summary.overallActivePct}%)`,
    `- Gym Adherence: ${gym.adherencePct}% (${gym.sessionsCompleted} workouts · ${gym.totalTonnageKg.toLocaleString()} kg)`,
    `- Daily Nutrition: ${nutritionStat} (${nutrition.daysLogged} days logged)`,
    `- Task Execution: ${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks} closed)`,
    `- Body Weight & Laundry: ${weightStat} · ${laundry.totalBatches} batches (${laundry.totalClothes} garments)`,
    ...(topStrength ? ['', `What Worked: ${topStrength.title} — ${topStrength.actionStep}`] : []),
    ...(topFocus ? [`${win.nextMonthName} Focus: ${topFocus.title} — ${topFocus.actionStep}`] : []),
    '',
    `Attached Document: ${recipient.attachmentFilename}`,
    `Full 5-page dossier with engagement heatmap, volume & 1RM trends, calorie tracking, meal-slot habits, task cadence, and ${win.nextMonthName} ${win.nextMonthYear} recommendations.`,
    '',
    `Prepared privately for ${recipient.email}. Manage delivery in LifeOS Settings or unsubscribe: ${options.unsubscribeUrl}`,
  ].join('\n');

  const weightRightVal =
    weight.endWeightKg !== null ? `${weight.endWeightKg} kg` : 'No logs';
  const weightRightSub =
    weight.entriesCount > 1 && weight.deltaKg !== null
      ? `${weight.deltaKg > 0 ? '+' : ''}${weight.deltaKg} kg delta`
      : weight.remainingToGoalKg !== null && weight.goalWeightKg
      ? `${Math.abs(weight.remainingToGoalKg)} kg to ${weight.goalWeightKg} kg goal`
      : weight.goalWeightKg
      ? `Goal ${weight.goalWeightKg} kg`
      : 'Weight tracking';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(subject)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&display=swap" rel="stylesheet" />
<style>
  @media only screen and (max-width: 540px) {
    .outer-pad { padding: 8px 6px !important; }
    .hero-pad { padding: 18px 16px !important; }
    .body-pad { padding: 18px 16px !important; }
    .footer-pad { padding: 14px 16px !important; }
    .hero-title { font-size: 19px !important; }
    .metric-row-pad { padding: 11px 12px !important; }
    .metric-val { font-size: 14.5px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#EEF2F6;color:#0F172A;font-family:'Google Sans Flex','Google Sans',Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#EEF2F6;">
    <tr>
      <td align="center" class="outer-pad" style="padding:20px 10px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #DCE3EC;">

          <!-- Obsidian Navy Masthead (2-row zero-collision layout) -->
          <tr>
            <td class="hero-pad" style="background-color:#0F172A;padding:20px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFFFF;border-radius:8px;">
                            <tr>
                              <td style="padding:4px;">
                                <img src="cid:${escapeHtml(logoCid)}" alt="LifeOS" width="22" height="22" style="display:block;width:22px;height:22px;border-radius:4px;" />
                              </td>
                            </tr>
                          </table>
                        </td>
                        <td valign="middle">
                          <span style="font-size:10.5px;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:#60A5FA;">LifeOS · Monthly Report</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 9px;border-radius:999px;background-color:#1E293B;color:#BFDBFE;font-size:10px;font-weight:700;letter-spacing:0.05em;white-space:nowrap;">
                      ${escapeHtml(compactPeriod)}
                    </span>
                  </td>
                </tr>
              </table>

              <p class="hero-title" style="margin:14px 0 3px 0;font-size:21px;font-weight:700;line-height:1.22;letter-spacing:-0.015em;color:#F8FAFC;">
                ${escapeHtml(win.monthName)} ${win.year} Performance Brief
              </p>
              <p style="margin:0;font-size:12.5px;line-height:1.4;color:#94A3B8;">
                Prepared privately for ${escapeHtml(recipient.displayName)}
              </p>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td class="body-pad" style="padding:22px 24px 20px 24px;">
              <p style="margin:0 0 6px 0;font-size:15.5px;font-weight:700;color:#0F172A;">
                Dear ${escapeHtml(firstName)},
              </p>
              <p style="margin:0 0 18px 0;font-size:13.5px;line-height:1.6;color:#334155;">
                Your structured performance summary for <strong>${escapeHtml(win.monthName)} ${win.year}</strong> is ready. Key metrics and priorities are summarized below, with complete charts in the attached 5-page dossier.
              </p>

              <!-- Responsive Single-Column Executive Ledger (zero 2-col wrapping on narrow phones) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;margin-bottom:16px;">
                <tr>
                  <td style="padding:10px 14px;background-color:#F1F5F9;border-bottom:1px solid #E2E8F0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#475569;">
                          Monthly Scorecard
                        </td>
                        <td align="right" valign="middle">
                          <span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:#DBEAFE;color:#1D4ED8;font-size:10px;font-weight:700;white-space:nowrap;">
                            ${summary.overallActivePct}% Active Presence
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Row 1: Active Consistency -->
                <tr>
                  <td class="metric-row-pad" style="padding:12px 14px;border-bottom:1px solid #E2E8F0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <p style="margin:0 0 2px 0;font-size:13px;font-weight:700;color:#0F172A;">Active Consistency</p>
                          <p style="margin:0;font-size:11.5px;color:#64748B;">Daily logged presence</p>
                        </td>
                        <td align="right" valign="middle" style="white-space:nowrap;">
                          <p class="metric-val" style="margin:0 0 1px 0;font-size:15px;font-weight:700;color:#0F172A;">${overallActiveDays} / ${win.totalDays} days</p>
                          <p style="margin:0;font-size:11px;font-weight:600;color:#2563EB;">${summary.overallActivePct}% of month</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Row 2: Gym Training -->
                <tr>
                  <td class="metric-row-pad" style="padding:12px 14px;border-bottom:1px solid #E2E8F0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <p style="margin:0 0 2px 0;font-size:13px;font-weight:700;color:#0F172A;">Gym Adherence</p>
                          <p style="margin:0;font-size:11.5px;color:#64748B;">${gym.sessionsCompleted} of ${gym.expectedSessions || gym.sessionsCompleted} sessions</p>
                        </td>
                        <td align="right" valign="middle" style="white-space:nowrap;">
                          <p class="metric-val" style="margin:0 0 1px 0;font-size:15px;font-weight:700;color:#0F172A;">${gym.adherencePct}%</p>
                          <p style="margin:0;font-size:11px;font-weight:600;color:#059669;">${gym.totalTonnageKg.toLocaleString()} kg total</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Row 3: Daily Nutrition -->
                <tr>
                  <td class="metric-row-pad" style="padding:12px 14px;border-bottom:1px solid #E2E8F0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <p style="margin:0 0 2px 0;font-size:13px;font-weight:700;color:#0F172A;">Daily Nutrition Avg</p>
                          <p style="margin:0;font-size:11.5px;color:#64748B;">${nutrition.daysLogged} days logged</p>
                        </td>
                        <td align="right" valign="middle" style="white-space:nowrap;">
                          <p class="metric-val" style="margin:0 0 1px 0;font-size:15px;font-weight:700;color:#0F172A;">${nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories.toLocaleString()} kcal` : 'No logs'}</p>
                          <p style="margin:0;font-size:11px;font-weight:600;color:#2563EB;">${nutrition.avgDailyProteinG}g protein/day</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Row 4: Task Closure -->
                <tr>
                  <td class="metric-row-pad" style="padding:12px 14px;border-bottom:1px solid #E2E8F0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <p style="margin:0 0 2px 0;font-size:13px;font-weight:700;color:#0F172A;">Task Execution</p>
                          <p style="margin:0;font-size:11.5px;color:#64748B;">${tasks.completedCount} of ${tasks.totalTasks} closed</p>
                        </td>
                        <td align="right" valign="middle" style="white-space:nowrap;">
                          <p class="metric-val" style="margin:0 0 1px 0;font-size:15px;font-weight:700;color:#0F172A;">${tasks.completionRatePct}%</p>
                          <p style="margin:0;font-size:11px;font-weight:600;color:#059669;">${tasks.pendingCount} pending</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Row 5: Body Weight & Laundry -->
                <tr>
                  <td class="metric-row-pad" style="padding:12px 14px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <p style="margin:0 0 2px 0;font-size:13px;font-weight:700;color:#0F172A;">Body &amp; Logistics</p>
                          <p style="margin:0;font-size:11.5px;color:#64748B;">${laundry.totalBatches} laundry · ${laundry.totalClothes} items</p>
                        </td>
                        <td align="right" valign="middle" style="white-space:nowrap;">
                          <p class="metric-val" style="margin:0 0 1px 0;font-size:15px;font-weight:700;color:#0F172A;">${escapeHtml(weightRightVal)}</p>
                          <p style="margin:0;font-size:11px;font-weight:600;color:#64748B;">${escapeHtml(weightRightSub)}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Top Recommendations Directly in Email -->
              ${
                topStrength
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ECFDF5;border:1px solid #A7F3D0;border-left:4px solid #059669;border-radius:10px;margin-bottom:10px;">
                      <tr>
                        <td style="padding:12px 14px;">
                          <p style="margin:0 0 3px 0;font-size:10px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:#047857;">Maintain · What Worked</p>
                          <p style="margin:0 0 3px 0;font-size:13px;font-weight:700;color:#064E3B;">${escapeHtml(topStrength.title)}</p>
                          <p style="margin:0;font-size:12px;line-height:1.45;color:#065F46;">${escapeHtml(topStrength.actionStep)}</p>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }

              ${
                topFocus
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFBEB;border:1px solid #FDE68A;border-left:4px solid #D97706;border-radius:10px;margin-bottom:16px;">
                      <tr>
                        <td style="padding:12px 14px;">
                          <p style="margin:0 0 3px 0;font-size:10px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:#B45309;">Adjust · ${escapeHtml(win.nextMonthName)} Priority</p>
                          <p style="margin:0 0 3px 0;font-size:13px;font-weight:700;color:#78350F;">${escapeHtml(topFocus.title)}</p>
                          <p style="margin:0;font-size:12px;line-height:1.45;color:#92400E;">${escapeHtml(topFocus.actionStep)}</p>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }

              <!-- Attached PDF Dossier Callout -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#EFF6FF;border:1px solid #BFDBFE;border-left:4px solid #2563EB;border-radius:10px;">
                <tr>
                  <td style="padding:13px 15px;">
                    <p style="margin:0 0 3px 0;font-size:10px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:#1D4ED8;">
                      Enclosed 5-Page Dossier (PDF)
                    </p>
                    <p style="margin:0 0 4px 0;font-size:13.5px;font-weight:700;color:#0F172A;">
                      ${escapeHtml(recipient.attachmentFilename)}
                    </p>
                    <p style="margin:0;font-size:12px;line-height:1.5;color:#334155;">
                      Open for your engagement calendar, training volume &amp; 1RM charts, calorie &amp; macro breakdown, meal-slot habits, task logistics, and full ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear} recommendations.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Formal Minimal Footer -->
          <tr>
            <td class="footer-pad" style="padding:14px 24px 18px 24px;border-top:1px solid #E2E8F0;background-color:#F8FAFC;">
              <p style="margin:0 0 4px 0;font-size:11.5px;line-height:1.5;color:#475569;">
                Prepared privately by <strong>LifeOS</strong> for ${escapeHtml(recipient.email)}.
              </p>
              <p style="margin:0;font-size:11px;line-height:1.45;color:#64748B;">
                Manage month-end reports inside LifeOS Settings or <a href="${escapeHtml(options.unsubscribeUrl)}" style="color:#2563EB;text-decoration:underline;">unsubscribe here</a>.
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
