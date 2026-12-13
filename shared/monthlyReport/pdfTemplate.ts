import fs from 'node:fs';
import path from 'node:path';
import type { MonthlyAnalyticsSummary } from './types.ts';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSigned(n: number, unit: string = ''): string {
  const prefix = n > 0 ? '+' : '';
  return `${prefix}${n.toLocaleString()}${unit ? ` ${unit}` : ''}`;
}

function clampLabel(raw: string, maxChars: number = 34): string {
  const s = String(raw || '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, maxChars - 1)}…`;
}

function loadEmbeddedFontCss(): string {
  const candidates = [
    path.resolve(
      process.cwd(),
      'node_modules/@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-full-normal.woff2'
    ),
    path.resolve(
      process.cwd(),
      'node_modules/@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-wght-normal.woff2'
    ),
  ];

  for (const fontPath of candidates) {
    try {
      if (fs.existsSync(fontPath)) {
        const b64 = fs.readFileSync(fontPath).toString('base64');
        return `
@font-face {
  font-family: 'Google Sans Flex';
  src: url('data:font/woff2;base64,${b64}') format('woff2');
  font-weight: 100 900;
  font-style: normal;
  font-display: block;
}`;
      }
    } catch {
      // Fallback safely to system fonts if file read fails
    }
  }
  return '';
}

function loadLogoSvgDataUri(): string {
  const svgPath = path.resolve(process.cwd(), 'public/icon-monochrome.svg');
  try {
    if (fs.existsSync(svgPath)) {
      const svg = fs.readFileSync(svgPath, 'utf8');
      const b64 = Buffer.from(svg, 'utf8').toString('base64');
      return `data:image/svg+xml;base64,${b64}`;
    }
  } catch {
    // Fallback inline mark below
  }
  const fallback =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#2563EB"/><circle cx="16" cy="16" r="6" fill="none" stroke="#FFFFFF" stroke-width="2.5"/></svg>';
  return `data:image/svg+xml;base64,${Buffer.from(fallback, 'utf8').toString('base64')}`;
}

/** Monochrome crisp Ice-Blue vector SVG icons (zero emojis). */
const ICONS = {
  dumbbell:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  nutrition:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0-9-9"/><path d="M12 3v9l6.3 6.3"/></svg>',
  tasks:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8"/></svg>',
  compass:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>',
} as const;

function renderHeatmapGrid(summary: MonthlyAnalyticsSummary): string {
  const { dailyActivity } = summary;
  if (!dailyActivity.length) return '';

  const firstDow = dailyActivity[0].dayOfWeek; // 0 = Sun..6 = Sat
  const monOffset = (firstDow + 6) % 7;
  const cells: string[] = [];

  for (let i = 0; i < monOffset; i++) {
    cells.push('<div class="hm-cell hm-empty"></div>');
  }

  for (const pt of dailyActivity) {
    const bgMap: Record<number, string> = {
      0: '#161B26',
      1: '#1E3A5F',
      2: '#2563EB',
      3: '#3B82F6',
      4: '#93C5FD',
    };
    const textColor = pt.intensity >= 3 ? '#090B10' : '#F8FAFC';
    const tags: string[] = [];
    if (pt.hasGym) tags.push('G');
    if (pt.hasNutrition) tags.push('N');
    if (pt.tasksCompleted > 0) tags.push('T');
    if (pt.hasLaundry) tags.push('L');

    cells.push(
      `<div class="hm-cell" style="background:${bgMap[pt.intensity]};color:${textColor};">
        <div class="hm-day">${pt.dayOfMonth}</div>
        <div class="hm-tags">${tags.join(' ')}</div>
      </div>`
    );
  }

  return `
    <div class="hm-weekdays">
      <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
    </div>
    <div class="hm-grid">${cells.join('')}</div>
    <div class="hm-legend">
      <span>Legend: G = Gym · N = Nutrition · T = Tasks · L = Laundry</span>
      <span class="hm-scale">
        <span>Less</span>
        <i style="background:#161B26"></i>
        <i style="background:#1E3A5F"></i>
        <i style="background:#2563EB"></i>
        <i style="background:#3B82F6"></i>
        <i style="background:#93C5FD"></i>
        <span>More</span>
      </span>
    </div>
  `;
}

function renderGymWeeklyChart(summary: MonthlyAnalyticsSummary): string {
  const weeks = summary.gym.weeklyBreakdown;
  const maxVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));

  const barWidth = 42;
  const gap = 34;
  const leftPad = 32;
  const svgW = leftPad + Math.max(1, weeks.length) * (barWidth + gap) + 8;
  const chartH = 72;
  const topPad = 18;

  const bars = weeks
    .map((w, idx) => {
      const x = leftPad + idx * (barWidth + gap);
      const h = w.tonnageKg > 0 ? Math.max(6, Math.round((w.tonnageKg / maxVol) * chartH)) : 2;
      const y = topPad + (chartH - h);
      const fill = w.tonnageKg > 0 ? 'url(#iceBarGrad)' : '#181D2B';
      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="5" fill="${fill}" />
        <text x="${x + barWidth / 2}" y="${y - 5}" text-anchor="middle" fill="#93C5FD" font-size="8.5" font-weight="700">${w.tonnageKg > 0 ? w.tonnageKg.toLocaleString() : '0'}</text>
        <text x="${x + barWidth / 2}" y="${topPad + chartH + 14}" text-anchor="middle" fill="#F8FAFC" font-size="9" font-weight="600">${escapeHtml(w.weekLabel)} (${w.sessions}x)</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 22}" class="chart-svg">
      <defs>
        <linearGradient id="iceBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#60A5FA"/>
          <stop offset="100%" stop-color="#2563EB"/>
        </linearGradient>
      </defs>
      <line x1="${leftPad - 8}" y1="${topPad + chartH}" x2="${svgW - 6}" y2="${topPad + chartH}" stroke="#212838" stroke-width="1"/>
      ${bars}
    </svg>
  `;
}

function renderNutritionCalorieChart(summary: MonthlyAnalyticsSummary): string {
  const series = summary.nutrition.dailySeries;
  const target = summary.nutrition.calorieTarget;
  const maxCal = Math.max(target * 1.2, ...series.map((d) => d.calories), 2000);

  const svgW = 540;
  const chartH = 74;
  const topPad = 10;
  const leftPad = 36;
  const usableW = svgW - leftPad - 10;
  const slotW = usableW / Math.max(1, series.length);
  const barW = Math.max(5, Math.min(10, slotW - 3));
  const targetY = topPad + chartH - Math.round((target / maxCal) * chartH);

  const bars = series
    .map((d, idx) => {
      const x = leftPad + idx * slotW + (slotW - barW) / 2;
      const h = d.hasLog ? Math.max(4, Math.round((d.calories / maxCal) * chartH)) : 2;
      const y = topPad + chartH - h;
      const fill = !d.hasLog
        ? '#181D2B'
        : d.calories > target * 1.1
        ? '#FBBF24'
        : d.calories < target * 0.8
        ? '#2563EB'
        : '#60A5FA';
      const showDayLabel = d.dayOfMonth === 1 || d.dayOfMonth % 5 === 0 || d.dayOfMonth === series.length;
      return `
        <rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${h}" rx="2" fill="${fill}" />
        ${
          showDayLabel
            ? `<text x="${(x + barW / 2).toFixed(1)}" y="${topPad + chartH + 12}" text-anchor="middle" fill="#94A3B8" font-size="7.5">${d.dayOfMonth}</text>`
            : ''
        }
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 18}" class="chart-svg">
      <line x1="${leftPad}" y1="${targetY}" x2="${svgW - 8}" y2="${targetY}" stroke="#93C5FD" stroke-dasharray="4 3" stroke-width="1" />
      <text x="${leftPad - 4}" y="${targetY + 3}" text-anchor="end" fill="#93C5FD" font-size="7.5" font-weight="700">${target}</text>
      <line x1="${leftPad}" y1="${topPad + chartH}" x2="${svgW - 8}" y2="${topPad + chartH}" stroke="#212838" stroke-width="1" />
      ${bars}
    </svg>
  `;
}

function renderTaskWeekdayChart(summary: MonthlyAnalyticsSummary): string {
  const days = summary.tasks.weekdayPattern;
  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const barW = 24;
  const gap = 16;
  const leftPad = 14;
  const chartH = 74;
  const topPad = 16;
  const svgW = leftPad + days.length * (barW + gap);

  const items = days
    .map((d, idx) => {
      const x = leftPad + idx * (barW + gap);
      const totalH = d.total > 0 ? Math.max(6, Math.round((d.total / maxTotal) * chartH)) : 2;
      const doneH = d.completed > 0 ? Math.max(4, Math.round((d.completed / maxTotal) * chartH)) : 0;
      const totalY = topPad + chartH - totalH;
      const doneY = topPad + chartH - doneH;
      return `
        <rect x="${x}" y="${totalY}" width="${barW}" height="${totalH}" rx="4" fill="#181D2B" />
        ${doneH > 0 ? `<rect x="${x}" y="${doneY}" width="${barW}" height="${doneH}" rx="4" fill="#60A5FA" />` : ''}
        <text x="${x + barW / 2}" y="${totalY - 4}" text-anchor="middle" fill="#93C5FD" font-size="7.5" font-weight="700">${d.completed}/${d.total}</text>
        <text x="${x + barW / 2}" y="${topPad + chartH + 12}" text-anchor="middle" fill="#94A3B8" font-size="8" font-weight="600">${escapeHtml(d.dayLabel.slice(0, 3))}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 18}" class="chart-svg">
      <line x1="${leftPad - 4}" y1="${topPad + chartH}" x2="${svgW - 6}" y2="${topPad + chartH}" stroke="#212838" stroke-width="1"/>
      ${items}
    </svg>
  `;
}

export function renderMonthlyAnalyticsPdfHtml(summary: MonthlyAnalyticsSummary): string {
  const fontCss = loadEmbeddedFontCss();
  const logoUri = loadLogoSvgDataUri();
  const { recipient, window: win, weight, gym, nutrition, diet, tasks, laundry, recommendations } = summary;

  const weightLine =
    weight.endWeightKg !== null
      ? `${weight.endWeightKg} kg${weight.deltaKg !== null ? ` (${formatSigned(weight.deltaKg, 'kg')})` : ''}`
      : 'No logs';
  const goalGapText =
    weight.remainingToGoalKg !== null
      ? `${Math.abs(weight.remainingToGoalKg)} kg from ${weight.goalWeightKg} kg goal`
      : weight.goalWeightKg
      ? `Target ${weight.goalWeightKg} kg`
      : 'No target set';

  const topGarments = laundry.garmentBreakdown.slice(0, 3);
  const garmentLine =
    topGarments.length > 0
      ? topGarments.map((g) => `${escapeHtml(g.category)}: ${g.count}`).join(' · ')
      : 'Zero batches recorded';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(recipient.attachmentFilename)}</title>
<style>
${fontCss}
@page {
  size: A4 portrait;
  margin: 12mm 11mm 12mm 11mm;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
html, body {
  background-color: #090B10;
  color: #CBD5E1;
  font-family: 'Google Sans Flex', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  font-variant-numeric: tabular-nums;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  font-size: 10.5px;
  line-height: 1.42;
  width: 100%;
  overflow-x: hidden;
}
.page-section {
  width: 100%;
  padding-bottom: 2px;
}
.page-break {
  break-before: page;
  page-break-before: always;
}
.avoid-break {
  break-inside: avoid;
  page-break-inside: avoid;
}
.card {
  background: #121620;
  border: none;
  border-radius: 13px;
  padding: 11px 13px;
  margin-bottom: 9px;
  width: 100%;
  min-width: 0;
  overflow: hidden;
}
.sub-tile {
  background: #181D2B;
  border: none;
  border-radius: 10px;
  padding: 9px 11px;
  min-width: 0;
  overflow: hidden;
}
.pill {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 999px;
  background: #17253D;
  color: #93C5FD;
  font-size: 8.2px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.pill-emerald {
  background: #112924;
  color: #34D399;
}
.pill-amber {
  background: #2A2112;
  color: #FBBF24;
}
.hero-header {
  background: #121620;
  border-radius: 14px;
  padding: 13px 16px;
  margin-bottom: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.brand-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.brand-logo-box {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #2563EB;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.brand-logo-box img {
  width: 20px;
  height: 20px;
  display: block;
  filter: brightness(0) invert(1);
}
.hero-eyebrow {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #60A5FA;
}
.hero-title {
  font-size: 16.5px;
  font-weight: 700;
  color: #F8FAFC;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.hero-sub {
  font-size: 9.5px;
  color: #94A3B8;
  margin-top: 2px;
}
.hero-meta {
  text-align: right;
  min-width: 0;
}
.hero-user {
  font-size: 12px;
  font-weight: 700;
  color: #F8FAFC;
}
.hero-email {
  font-size: 9px;
  color: #93C5FD;
  margin-top: 1px;
}
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin: 4px 0 8px 0;
}
.section-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.icon-box {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: #17253D;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.section-h2 {
  font-size: 13px;
  font-weight: 700;
  color: #F8FAFC;
  letter-spacing: -0.01em;
}
.section-sub {
  font-size: 9px;
  color: #94A3B8;
}
.grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 9px;
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 9px;
}
.kpi-label {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #94A3B8;
  margin-bottom: 4px;
}
.kpi-val {
  font-size: 15px;
  font-weight: 700;
  color: #F8FAFC;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.kpi-foot {
  font-size: 8.8px;
  color: #60A5FA;
  font-weight: 600;
  margin-top: 3px;
}
.kpi-foot-emerald {
  color: #34D399;
}
.kpi-foot-amber {
  color: #FBBF24;
}
.kpi-foot-muted {
  color: #94A3B8;
}
.card-title {
  font-size: 8.8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: #60A5FA;
  margin-bottom: 7px;
}
.summary-copy {
  font-size: 10.2px;
  line-height: 1.48;
  color: #CBD5E1;
  overflow-wrap: anywhere;
}
.hm-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 4px;
  font-size: 8px;
  font-weight: 700;
  color: #94A3B8;
  text-align: center;
  text-transform: uppercase;
}
.hm-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}
.hm-cell {
  border-radius: 6px;
  height: 27px;
  padding: 4px 5px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
}
.hm-empty {
  background: transparent;
}
.hm-day {
  font-size: 8.5px;
  font-weight: 700;
  line-height: 1;
}
.hm-tags {
  font-size: 7px;
  font-weight: 600;
  opacity: 0.88;
  line-height: 1;
}
.hm-legend {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  font-size: 8.2px;
  color: #94A3B8;
}
.hm-scale {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.hm-scale i {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 3px;
}
.chart-svg {
  width: 100%;
  height: auto;
  display: block;
}
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
th {
  text-align: left;
  font-size: 7.8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94A3B8;
  padding: 4px 5px 5px 0;
  border-bottom: 1px solid #212838;
}
td {
  font-size: 9.2px;
  color: #CBD5E1;
  padding: 5.5px 5px 5.5px 0;
  border-bottom: 1px solid #1C2331;
  vertical-align: top;
  overflow-wrap: anywhere;
  word-break: break-word;
}
tr:last-child td {
  border-bottom: none;
}
.num {
  text-align: right;
  white-space: nowrap;
}
.strong {
  font-weight: 600;
  color: #F8FAFC;
}
.accent-cell {
  color: #93C5FD;
  font-weight: 700;
}
.rec-card {
  background: #121620;
  border-radius: 12px;
  padding: 11px 13px;
  min-width: 0;
  overflow: hidden;
}
.rec-item {
  padding: 7px 0;
  border-bottom: 1px solid #212838;
}
.rec-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.rec-title {
  font-size: 10px;
  font-weight: 700;
  color: #F8FAFC;
  margin-bottom: 2px;
}
.rec-obs {
  font-size: 9px;
  color: #CBD5E1;
  line-height: 1.38;
  margin-bottom: 2px;
  overflow-wrap: anywhere;
}
.rec-act-emerald {
  font-size: 8.8px;
  font-weight: 600;
  color: #34D399;
}
.rec-act-amber {
  font-size: 8.8px;
  font-weight: 600;
  color: #FBBF24;
}
.empty-note {
  font-size: 9px;
  color: #94A3B8;
  padding: 3px 0;
}
</style>
</head>
<body>

  <!-- PAGE 1: MASTHEAD + EXECUTIVE SUMMARY + KPI SCORECARD + HEATMAP -->
  <section class="page-section">
    <div class="hero-header avoid-break">
      <div class="brand-row">
        <div class="brand-logo-box"><img src="${logoUri}" alt="LifeOS" /></div>
        <div>
          <div class="hero-eyebrow">LifeOS · Executive Performance Report</div>
          <div class="hero-title">${escapeHtml(win.monthName)} ${win.year}</div>
          <div class="hero-sub">Reporting Window: ${escapeHtml(win.startDate)} to ${escapeHtml(win.endDate)}</div>
        </div>
      </div>
      <div class="hero-meta">
        <div class="hero-user">${escapeHtml(recipient.displayName)}</div>
        <div class="hero-email">${escapeHtml(recipient.email)}</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Executive Overview</div>
      <p class="summary-copy">${escapeHtml(recommendations.executiveSummary)}</p>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Active Consistency</div>
        <div class="kpi-val">${summary.overallActiveDays} / ${win.totalDays}</div>
        <div class="kpi-foot">${summary.overallActivePct}% monthly presence</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Gym Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot kpi-foot-emerald">${gym.sessionsCompleted} of ${gym.expectedSessions} workouts</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Daily Nutrition Avg</div>
        <div class="kpi-val">${nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories} kcal` : 'No logs'}</div>
        <div class="kpi-foot">${nutrition.avgDailyProteinG}g protein · ${nutrition.daysLogged}d</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Task Execution</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot kpi-foot-emerald">${tasks.completedCount} / ${tasks.totalTasks} closed</div>
      </div>
    </div>

    <div class="grid-2 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Weight Trajectory</div>
        <div class="kpi-val">${escapeHtml(weightLine)}</div>
        <div class="kpi-foot">${escapeHtml(goalGapText)} (${weight.entriesCount} logs)</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Laundry Summary</div>
        <div class="kpi-val">${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}</div>
        <div class="kpi-foot kpi-foot-muted">${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d turnaround` : `${laundry.pendingBatches} open`}</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Daily Engagement Matrix (${escapeHtml(win.monthName)} ${win.year})</div>
      ${renderHeatmapGrid(summary)}
    </div>
  </section>

  <!-- PAGE 2: TRAINING PERFORMANCE + NUTRITION & MESS LEDGER -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.dumbbell}</div>
        <div>
          <h2 class="section-h2">1. Training &amp; Strength Progression</h2>
          <div class="section-sub">Volume tonnage, split completion, and peak 1RM movement</div>
        </div>
      </div>
      <span class="pill">${gym.sessionsCompleted} Sessions</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Total Tonnage</div>
        <div class="kpi-val">${gym.totalTonnageKg.toLocaleString()} kg</div>
        <div class="kpi-foot">${gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs prior` : 'Cumulative load'}</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Completed Sets</div>
        <div class="kpi-val">${gym.totalCompletedSets}</div>
        <div class="kpi-foot">${gym.totalReps.toLocaleString()} total reps</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Split Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot kpi-foot-emerald">${gym.expectedSessions} planned splits</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Session</div>
        <div class="kpi-val">${gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--'}</div>
        <div class="kpi-foot kpi-foot-muted">Timed workouts</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Weekly Volume (KG) &amp; Completed Sessions</div>
      ${renderGymWeeklyChart(summary)}
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Split Adherence</div>
        ${
          gym.splitBreakdown.length
            ? `<table>
                <thead><tr><th>Split</th><th class="num">Done</th><th class="num">Rate</th></tr></thead>
                <tbody>
                  ${gym.splitBreakdown
                    .slice(0, 5)
                    .map(
                      (sp) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(sp.splitType, 18))}</td><td class="num">${sp.completedCount}/${sp.scheduledCount}</td><td class="num accent-cell">${sp.adherencePct}%</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">No scheduled splits logged.</p>`
        }
      </div>
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Top Lifts (Est. 1RM)</div>
        ${
          gym.topExercises.length
            ? `<table>
                <thead><tr><th>Exercise</th><th class="num">Best</th><th class="num">1RM</th></tr></thead>
                <tbody>
                  ${gym.topExercises
                    .slice(0, 5)
                    .map(
                      (ex) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(ex.name, 26))}</td><td class="num">${ex.bestWeightKg}x${ex.bestReps}</td><td class="num accent-cell">${ex.est1RmKg} kg</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">Log completed sets to track 1RM progress.</p>`
        }
      </div>
    </div>

    <div class="section-head avoid-break" style="margin-top:10px">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.nutrition}</div>
        <div>
          <h2 class="section-h2">2. Nutrition &amp; Mess Adherence</h2>
          <div class="section-sub">Daily energy vs target · ${escapeHtml(diet.messPreference.toUpperCase())} mess profile</div>
        </div>
      </div>
      <span class="pill">${nutrition.daysLogged}/${win.totalDays} Logged</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Daily Avg Kcal</div>
        <div class="kpi-val">${nutrition.avgDailyCalories.toLocaleString()}</div>
        <div class="kpi-foot">Goal ${nutrition.calorieTarget} (${formatSigned(nutrition.avgVarianceKcal)})</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Protein</div>
        <div class="kpi-val">${nutrition.avgDailyProteinG}g</div>
        <div class="kpi-foot kpi-foot-emerald">${nutrition.proteinTargetHitPct}% hit &gt;= ${nutrition.proteinTargetG}g</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Macro Split (P/C/F)</div>
        <div class="kpi-val">${nutrition.macroSharePct.protein}/${nutrition.macroSharePct.carbs}/${nutrition.macroSharePct.fats}%</div>
        <div class="kpi-foot kpi-foot-muted">${nutrition.avgDailyCarbsG}g C · ${nutrition.avgDailyFatsG}g F</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Mess vs Extras</div>
        <div class="kpi-val">${100 - diet.extraCalorieSharePct}% / ${diet.extraCalorieSharePct}%</div>
        <div class="kpi-foot ${diet.extraCalorieSharePct > 25 ? 'kpi-foot-amber' : ''}">Night Canteen: ${diet.nightCanteenSharePct}%</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Daily Calorie Intake vs ${nutrition.calorieTarget} Kcal Target</div>
      ${renderNutritionCalorieChart(summary)}
    </div>

    <div class="grid-2 avoid-break" style="margin-bottom:0">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Meal-Slot Adherence</div>
        <table>
          <thead><tr><th>Slot</th><th class="num">Log / Skip</th><th class="num">Avg Kcal (P)</th></tr></thead>
          <tbody>
            ${diet.slotStats
              .map(
                (s) =>
                  `<tr><td class="strong">${escapeHtml(s.label)}</td><td class="num">${s.loggedDays}d / ${s.skippedDays}sk</td><td class="num accent-cell">${s.avgCaloriesWhenEaten} (${s.avgProteinWhenEaten}g)</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Top Repeated Foods</div>
        ${
          diet.topFoods.length
            ? `<table>
                <thead><tr><th>Food Item</th><th class="num">Freq</th><th class="num">Protein</th></tr></thead>
                <tbody>
                  ${diet.topFoods
                    .slice(0, 4)
                    .map(
                      (f) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(`${f.name}${f.extraCount > 0 ? ' *' : ''}`, 28))}</td><td class="num">${f.count}x</td><td class="num accent-cell">${f.totalProteinG}g P</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">No meal items logged this month.</p>`
        }
      </div>
    </div>
  </section>

  <!-- PAGE 3: EXECUTION, LOGISTICS & NEXT-MONTH EXECUTIVE ACTION PLAN -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.tasks}</div>
        <div>
          <h2 class="section-h2">3. Execution &amp; Daily Logistics</h2>
          <div class="section-sub">To-Do completion cadence, laundry turnaround, and open items</div>
        </div>
      </div>
      <span class="pill">${tasks.completedCount}/${tasks.totalTasks} Tasks</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Task Completion</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot kpi-foot-emerald">${tasks.pendingCount} pending</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">On-Time Rate</div>
        <div class="kpi-val">${tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--'}</div>
        <div class="kpi-foot kpi-foot-muted">${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Laundry Batches</div>
        <div class="kpi-val">${laundry.totalBatches}</div>
        <div class="kpi-foot">${laundry.totalClothes} garments (${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : `${laundry.pendingBatches} open`})</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Weekday Split</div>
        <div class="kpi-val">${nutrition.weekdayAvgKcal} / ${nutrition.weekendAvgKcal}</div>
        <div class="kpi-foot kpi-foot-muted">Weekday vs weekend kcal</div>
      </div>
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Weekday Task Closure</div>
        ${renderTaskWeekdayChart(summary)}
      </div>
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Backlog &amp; Garment Mix</div>
        <p style="font-size:9.2px;font-weight:600;color:#F8FAFC;margin-bottom:8px;">Garments: <span style="color:#CBD5E1;font-weight:400;">${garmentLine}</span></p>
        <div style="font-size:8px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#FBBF24;margin-bottom:5px;">Open Carried-Over Tasks</div>
        ${
          tasks.carriedOverSamples.length
            ? tasks.carriedOverSamples
                .slice(0, 3)
                .map((txt) => `<div style="font-size:9px;color:#CBD5E1;margin-bottom:4px;overflow-wrap:anywhere;">• ${escapeHtml(clampLabel(txt, 46))}</div>`)
                .join('')
            : `<p style="font-size:9px;color:#34D399;">All tasks closed at month-end.</p>`
        }
      </div>
    </div>

    <div class="section-head avoid-break" style="margin-top:12px">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.compass}</div>
        <div>
          <h2 class="section-h2">4. Priorities &amp; Targets for ${escapeHtml(win.nextMonthName)}</h2>
          <div class="section-sub">Focused adjustments and calibrated benchmarks for the month ahead</div>
        </div>
      </div>
    </div>

    <div class="grid-2 avoid-break">
      <div class="rec-card">
        <span class="pill pill-emerald" style="margin-bottom:6px">Maintain · What Worked</span>
        ${recommendations.strengths
          .slice(0, 2)
          .map(
            (item) => `
          <div class="rec-item">
            <div class="rec-title">${escapeHtml(item.title)}</div>
            <div class="rec-obs">${escapeHtml(item.observation)}</div>
            <div class="rec-act-emerald">Keep: ${escapeHtml(item.actionStep)}</div>
          </div>`
          )
          .join('')}
      </div>

      <div class="rec-card">
        <span class="pill pill-amber" style="margin-bottom:6px">Adjust · ${escapeHtml(win.nextMonthName)} Focus</span>
        ${recommendations.thinkAgain
          .slice(0, 2)
          .map(
            (item) => `
          <div class="rec-item">
            <div class="rec-title">${escapeHtml(item.title)}</div>
            <div class="rec-obs">${escapeHtml(item.observation)}</div>
            <div class="rec-act-amber">Action: ${escapeHtml(item.actionStep)}</div>
          </div>`
          )
          .join('')}
      </div>
    </div>

    <div class="card avoid-break" style="margin-bottom:0">
      <div class="card-title">Calibrated Targets · ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear}</div>
      <table>
        <thead>
          <tr>
            <th style="width:24%">Domain</th>
            <th style="width:28%">Benchmark</th>
            <th class="num" style="width:25%">${escapeHtml(win.shortMonthName)} Actual</th>
            <th class="num" style="width:23%">${escapeHtml(win.nextMonthName)} Target</th>
          </tr>
        </thead>
        <tbody>
          ${recommendations.nextMonthTargets
            .map(
              (t) =>
                `<tr><td class="strong">${escapeHtml(t.domain)}</td><td>${escapeHtml(t.metric)}</td><td class="num">${escapeHtml(t.lastMonthActual)}</td><td class="num accent-cell">${escapeHtml(t.nextMonthTarget)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>

</body>
</html>`;
}
