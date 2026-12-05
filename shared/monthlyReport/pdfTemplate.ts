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
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#B54B6B"/><circle cx="16" cy="16" r="6" fill="none" stroke="#FFFFFF" stroke-width="2.5"/></svg>';
  return `data:image/svg+xml;base64,${Buffer.from(fallback, 'utf8').toString('base64')}`;
}

/** Monochrome geometric SVG icons matching Phosphor outlines (zero emojis). */
const ICONS = {
  dumbbell:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  nutrition:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0-9-9"/><path d="M12 3v9l6.3 6.3"/></svg>',
  diet:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v7a3 3 0 0 0 6 0V3M10 3v18M17 3v18M17 13h3V6a3 3 0 0 0-3-3"/></svg>',
  tasks:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8"/></svg>',
  laundry:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4l4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3a4 4 0 0 0 8 0z"/></svg>',
  compass:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#E28BA4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#EDB0C2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>',
  alert:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#D6708D" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><circle cx="12" cy="16" r="0.8" fill="#D6708D"/></svg>',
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
      0: 'rgba(255, 255, 255, 0.04)',
      1: 'rgba(181, 75, 107, 0.25)',
      2: 'rgba(181, 75, 107, 0.48)',
      3: 'rgba(201, 97, 128, 0.72)',
      4: '#E28BA4',
    };
    const textColor = pt.intensity >= 3 ? '#12090D' : '#E8DCE0';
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
      <span>Domain tags: G = Gym · N = Nutrition · T = Tasks · L = Laundry</span>
      <span class="hm-scale">
        <span>Less</span>
        <i style="background:rgba(255,255,255,0.06)"></i>
        <i style="background:rgba(181,75,107,0.28)"></i>
        <i style="background:rgba(181,75,107,0.52)"></i>
        <i style="background:rgba(201,97,128,0.75)"></i>
        <i style="background:#E28BA4"></i>
        <span>More</span>
      </span>
    </div>
  `;
}

function renderGymWeeklyChart(summary: MonthlyAnalyticsSummary): string {
  const weeks = summary.gym.weeklyBreakdown;
  const maxVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));

  const barWidth = 44;
  const gap = 34;
  const leftPad = 36;
  const svgW = leftPad + weeks.length * (barWidth + gap) + 12;
  const chartH = 112;
  const topPad = 24;

  const bars = weeks
    .map((w, idx) => {
      const x = leftPad + idx * (barWidth + gap);
      const h = w.tonnageKg > 0 ? Math.max(8, Math.round((w.tonnageKg / maxVol) * chartH)) : 3;
      const y = topPad + (chartH - h);
      const fill = w.tonnageKg > 0 ? 'url(#burgBarGrad)' : 'rgba(255,255,255,0.08)';
      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="7" fill="${fill}" />
        <text x="${x + barWidth / 2}" y="${y - 6}" text-anchor="middle" fill="#EDB0C2" font-size="9" font-weight="700">${w.tonnageKg > 0 ? w.tonnageKg.toLocaleString() : '0'}</text>
        <text x="${x + barWidth / 2}" y="${topPad + chartH + 15}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="600">${escapeHtml(w.weekLabel)}</text>
        <text x="${x + barWidth / 2}" y="${topPad + chartH + 27}" text-anchor="middle" fill="#A8959D" font-size="8.5">${w.sessions}x · ${w.completedSets}s</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 34}" class="chart-svg">
      <defs>
        <linearGradient id="burgBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E28BA4"/>
          <stop offset="100%" stop-color="#9E3E5B"/>
        </linearGradient>
      </defs>
      <line x1="${leftPad - 8}" y1="${topPad + chartH}" x2="${svgW - 6}" y2="${topPad + chartH}" stroke="rgba(226,139,164,0.18)" stroke-width="1"/>
      ${bars}
    </svg>
  `;
}

function renderNutritionCalorieChart(summary: MonthlyAnalyticsSummary): string {
  const series = summary.nutrition.dailySeries;
  const target = summary.nutrition.calorieTarget;
  const maxCal = Math.max(target * 1.2, ...series.map((d) => d.calories), 2000);

  const svgW = 540;
  const chartH = 112;
  const topPad = 14;
  const leftPad = 36;
  const usableW = svgW - leftPad - 10;
  const slotW = usableW / Math.max(1, series.length);
  const barW = Math.max(5, Math.min(11, slotW - 3));
  const targetY = topPad + chartH - Math.round((target / maxCal) * chartH);

  const bars = series
    .map((d, idx) => {
      const x = leftPad + idx * slotW + (slotW - barW) / 2;
      const h = d.hasLog ? Math.max(4, Math.round((d.calories / maxCal) * chartH)) : 2;
      const y = topPad + chartH - h;
      const fill = !d.hasLog
        ? 'rgba(255,255,255,0.06)'
        : d.calories > target * 1.1
        ? '#F0B6C7'
        : d.calories < target * 0.8
        ? '#9E3E5B'
        : '#C96180';
      const showDayLabel = d.dayOfMonth === 1 || d.dayOfMonth % 5 === 0 || d.dayOfMonth === series.length;
      return `
        <rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${h}" rx="2.5" fill="${fill}" />
        ${
          showDayLabel
            ? `<text x="${(x + barW / 2).toFixed(1)}" y="${topPad + chartH + 14}" text-anchor="middle" fill="#A8959D" font-size="8">${d.dayOfMonth}</text>`
            : ''
        }
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 22}" class="chart-svg">
      <line x1="${leftPad}" y1="${targetY}" x2="${svgW - 8}" y2="${targetY}" stroke="#E28BA4" stroke-dasharray="4 3" stroke-width="1" />
      <text x="${leftPad - 4}" y="${targetY + 3}" text-anchor="end" fill="#E28BA4" font-size="8" font-weight="700">${target}</text>
      <line x1="${leftPad}" y1="${topPad + chartH}" x2="${svgW - 8}" y2="${topPad + chartH}" stroke="rgba(226,139,164,0.16)" stroke-width="1" />
      ${bars}
    </svg>
  `;
}

function renderTaskWeekdayChart(summary: MonthlyAnalyticsSummary): string {
  const days = summary.tasks.weekdayPattern;
  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const barW = 36;
  const gap = 24;
  const leftPad = 24;
  const chartH = 92;
  const topPad = 18;
  const svgW = leftPad + days.length * (barW + gap);

  const items = days
    .map((d, idx) => {
      const x = leftPad + idx * (barW + gap);
      const totalH = d.total > 0 ? Math.max(8, Math.round((d.total / maxTotal) * chartH)) : 3;
      const doneH = d.completed > 0 ? Math.max(4, Math.round((d.completed / maxTotal) * chartH)) : 0;
      const totalY = topPad + chartH - totalH;
      const doneY = topPad + chartH - doneH;
      return `
        <rect x="${x}" y="${totalY}" width="${barW}" height="${totalH}" rx="6" fill="rgba(181,75,107,0.20)" />
        ${doneH > 0 ? `<rect x="${x}" y="${doneY}" width="${barW}" height="${doneH}" rx="6" fill="#C96180" />` : ''}
        <text x="${x + barW / 2}" y="${totalY - 5}" text-anchor="middle" fill="#EDB0C2" font-size="8.5" font-weight="700">${d.completed}/${d.total}</text>
        <text x="${x + barW / 2}" y="${topPad + chartH + 14}" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="600">${escapeHtml(d.dayLabel)}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 22}" class="chart-svg">
      <line x1="${leftPad - 6}" y1="${topPad + chartH}" x2="${svgW - 8}" y2="${topPad + chartH}" stroke="rgba(226,139,164,0.16)" stroke-width="1"/>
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

  const generatedLabel = `${win.monthName} ${win.year}`;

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
  margin: 13mm 12mm 13mm 12mm;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
html, body {
  background-color: #000000;
  color: #F4ECEF;
  font-family: 'Google Sans Flex', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  font-variant-numeric: tabular-nums;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  font-size: 11px;
  line-height: 1.45;
  width: 100%;
  overflow-x: hidden;
}
.page-section {
  width: 100%;
  padding-bottom: 4px;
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
  background: linear-gradient(145deg, rgba(201, 97, 128, 0.13) 0%, #150E12 52%, #0E080B 100%);
  border: none;
  border-radius: 16px;
  padding: 13px 15px;
  margin-bottom: 11px;
  width: 100%;
  overflow: hidden;
}
.sub-tile {
  background: linear-gradient(145deg, rgba(201, 97, 128, 0.11) 0%, #1C1217 100%);
  border: none;
  border-radius: 12px;
  padding: 10px 12px;
  min-width: 0;
  overflow: hidden;
}
.pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(181, 75, 107, 0.22);
  color: #EDB0C2;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.hero-header {
  background: linear-gradient(135deg, rgba(201, 97, 128, 0.22) 0%, #1B1016 58%, #10090D 100%);
  border-radius: 20px;
  padding: 16px 18px;
  margin-bottom: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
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
  border-radius: 10px;
  background: linear-gradient(135deg, #B54B6B 0%, #9E3E5B 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.brand-logo-box img {
  width: 20px;
  height: 20px;
  filter: brightness(0) invert(1);
}
.title-xl {
  font-size: 18px;
  font-weight: 800;
  color: #FFFFFF;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.subtitle-muted {
  font-size: 10px;
  color: #BBA9B1;
  margin-top: 2px;
  overflow-wrap: anywhere;
}
.recipient-box {
  text-align: right;
  flex-shrink: 0;
  max-width: 44%;
}
.recipient-name {
  font-size: 12px;
  font-weight: 700;
  color: #FFFFFF;
  overflow-wrap: anywhere;
}
.recipient-email {
  font-size: 9.5px;
  color: #E28BA4;
  overflow-wrap: anywhere;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.section-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.icon-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: rgba(181, 75, 107, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.section-title {
  font-size: 14px;
  font-weight: 800;
  color: #FFFFFF;
  letter-spacing: -0.01em;
}
.section-sub {
  font-size: 9.5px;
  color: #A8959D;
}
.grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 11px;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 11px;
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 11px;
}
.kpi-label {
  font-size: 8.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #B49EA7;
}
.kpi-val {
  font-size: 16px;
  font-weight: 800;
  color: #FFFFFF;
  margin-top: 3px;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.kpi-foot {
  font-size: 9px;
  color: #E28BA4;
  margin-top: 3px;
  overflow-wrap: anywhere;
}
.card-title {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #E28BA4;
  margin-bottom: 8px;
}
.body-copy {
  font-size: 10.5px;
  color: #E5D9DE;
  line-height: 1.5;
  overflow-wrap: anywhere;
  word-break: break-word;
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
  font-size: 8.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #B49EA7;
  padding: 5px 6px 6px 6px;
  border-bottom: 1px solid rgba(226, 139, 164, 0.16);
}
td {
  font-size: 9.8px;
  color: #F4ECEF;
  padding: 6px 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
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
.accent {
  color: #EDB0C2;
  font-weight: 700;
}
.muted {
  color: #A8959D;
}
.hm-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 5px;
  text-align: center;
  font-size: 8.5px;
  font-weight: 700;
  color: #A8959D;
  text-transform: uppercase;
}
.hm-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}
.hm-cell {
  border-radius: 8px;
  padding: 5px 4px;
  min-height: 31px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.hm-empty {
  background: transparent;
}
.hm-day {
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
}
.hm-tags {
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.02em;
  opacity: 0.85;
  margin-top: 3px;
}
.hm-legend {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  font-size: 8.5px;
  color: #A8959D;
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
.rec-card {
  background: linear-gradient(145deg, rgba(201, 97, 128, 0.12) 0%, #150E12 100%);
  border-radius: 13px;
  padding: 10px 12px;
  margin-bottom: 8px;
  break-inside: avoid;
  page-break-inside: avoid;
}
.rec-head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
}
.rec-title {
  font-size: 11px;
  font-weight: 700;
  color: #FFFFFF;
  overflow-wrap: anywhere;
}
.rec-action {
  margin-top: 4px;
  font-size: 9.8px;
  color: #EDB0C2;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.empty-note {
  font-size: 10px;
  color: #BBA9B1;
  padding: 8px 2px;
}
.progress-track {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
  display: flex;
  margin-top: 7px;
}
.pdf-footer-sign {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(226, 139, 164, 0.14);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 8.5px;
  color: #9E8A93;
}
</style>
</head>
<body>

  <!-- ═══ PAGE 1: EXECUTIVE OVERVIEW ═══ -->
  <section class="page-section">
    <div class="hero-header avoid-break">
      <div class="brand-row">
        <div class="brand-logo-box">
          <img src="${logoUri}" alt="LifeOS" />
        </div>
        <div>
          <div class="title-xl">Monthly Analytics Report</div>
          <div class="subtitle-muted">${escapeHtml(generatedLabel)} · Window: ${escapeHtml(win.startDate)} to ${escapeHtml(win.endDate)}</div>
        </div>
      </div>
      <div class="recipient-box">
        <div class="recipient-name">${escapeHtml(recipient.displayName)}</div>
        <div class="recipient-email">${escapeHtml(recipient.email)}</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Month In Review</div>
      <p class="body-copy">${escapeHtml(recommendations.executiveSummary)}</p>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Active Days</div>
        <div class="kpi-val">${summary.overallActiveDays} / ${win.totalDays}</div>
        <div class="kpi-foot">${summary.overallActivePct}% monthly presence</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Gym Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot">${gym.sessionsCompleted} of ${gym.expectedSessions} splits</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Nutrition Avg</div>
        <div class="kpi-val">${nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories} kcal` : 'No logs'}</div>
        <div class="kpi-foot">${nutrition.avgDailyProteinG}g protein · ${nutrition.daysLogged}d</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">To-Do Closure</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot">${tasks.completedCount} / ${tasks.totalTasks} completed</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Daily Engagement Matrix (${escapeHtml(win.monthName)} ${win.year})</div>
      ${renderHeatmapGrid(summary)}
    </div>

    <div class="grid-2 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Body Weight Trajectory</div>
        <div class="kpi-val">${escapeHtml(weightLine)}</div>
        <div class="kpi-foot">${escapeHtml(goalGapText)} (${weight.entriesCount} log${weight.entriesCount === 1 ? '' : 's'})</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Laundry Turnaround</div>
        <div class="kpi-val">${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}</div>
        <div class="kpi-foot">${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg turnaround` : `${laundry.pendingBatches} active`}</div>
      </div>
    </div>
  </section>

  <!-- ═══ PAGE 2: GYM ANALYTICS ═══ -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.dumbbell}</div>
        <div>
          <div class="section-title">1. Gym & Training Performance</div>
          <div class="section-sub">Split consistency, weekly tonnage volume, and top strength progressions</div>
        </div>
      </div>
      <span class="pill">${gym.sessionsCompleted} Sessions</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Total Tonnage</div>
        <div class="kpi-val">${gym.totalTonnageKg.toLocaleString()} kg</div>
        <div class="kpi-foot">${gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs ${win.prevMonthKey}` : 'Monthly cumulative load'}</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Completed Sets</div>
        <div class="kpi-val">${gym.totalCompletedSets}</div>
        <div class="kpi-foot">${gym.totalReps.toLocaleString()} total reps</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Split Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot">Expected: ${gym.expectedSessions} workouts</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Duration</div>
        <div class="kpi-val">${gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--'}</div>
        <div class="kpi-foot">Timed session avg</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Weekly Training Tonnage (kg) & Sessions</div>
      ${renderGymWeeklyChart(summary)}
    </div>

    <div class="card avoid-break">
      <div class="card-title">Split Adherence Breakdown</div>
      ${
        gym.splitBreakdown.length === 0
          ? '<p class="empty-note">No workout splits recorded during this period.</p>'
          : `<table>
              <colgroup>
                <col style="width:32%"/><col style="width:17%"/><col style="width:17%"/><col style="width:16%"/><col style="width:18%"/>
              </colgroup>
              <thead>
                <tr><th>Split Type</th><th class="num">Planned</th><th class="num">Done</th><th class="num">Adherence</th><th class="num">Volume (kg)</th></tr>
              </thead>
              <tbody>
                ${gym.splitBreakdown
                  .map(
                    (sp) => `<tr>
                      <td><strong>${escapeHtml(sp.splitType)}</strong></td>
                      <td class="num muted">${sp.scheduledCount}</td>
                      <td class="num">${sp.completedCount}</td>
                      <td class="num accent">${sp.adherencePct}%</td>
                      <td class="num">${sp.tonnageKg.toLocaleString()}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
      }
    </div>

    <div class="card avoid-break">
      <div class="card-title">Top Exercises & Estimated 1RM Progression</div>
      ${
        gym.topExercises.length === 0
          ? '<p class="empty-note">Log completed exercise sets to unlock estimated 1RM progression curves next month.</p>'
          : `<table>
              <colgroup>
                <col style="width:34%"/><col style="width:12%"/><col style="width:20%"/><col style="width:17%"/><col style="width:17%"/>
              </colgroup>
              <thead>
                <tr><th>Exercise</th><th class="num">Sets</th><th class="num">Best Set</th><th class="num">Est. 1RM</th><th class="num">Month Delta</th></tr>
              </thead>
              <tbody>
                ${gym.topExercises
                  .map(
                    (ex) => `<tr>
                      <td>${escapeHtml(ex.name)}</td>
                      <td class="num muted">${ex.completedSets}</td>
                      <td class="num">${ex.bestWeightKg} kg x ${ex.bestReps}</td>
                      <td class="num accent">${ex.est1RmKg} kg</td>
                      <td class="num">${ex.gain1RmKg !== 0 ? formatSigned(ex.gain1RmKg, 'kg') : 'Steady'}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
      }
    </div>
  </section>

  <!-- ═══ PAGE 3: NUTRITION ANALYTICS ═══ -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.nutrition}</div>
        <div>
          <div class="section-title">2. Nutrition & Macronutrient Ledger</div>
          <div class="section-sub">Daily caloric balance, macro targets, and weekday vs weekend rhythm</div>
        </div>
      </div>
      <span class="pill">${nutrition.daysLogged} / ${win.totalDays} Days Logged</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Daily Avg Calories</div>
        <div class="kpi-val">${nutrition.avgDailyCalories.toLocaleString()}</div>
        <div class="kpi-foot">Target: ${nutrition.calorieTarget.toLocaleString()} kcal (${formatSigned(nutrition.avgVarianceKcal)})</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Daily Protein</div>
        <div class="kpi-val">${nutrition.avgDailyProteinG}g</div>
        <div class="kpi-foot">${nutrition.proteinTargetHitPct}% days hit >= ${nutrition.proteinTargetG}g</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Carbs / Fats</div>
        <div class="kpi-val">${nutrition.avgDailyCarbsG}g / ${nutrition.avgDailyFatsG}g</div>
        <div class="kpi-foot">Daily mean logged macros</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">On-Target Days</div>
        <div class="kpi-val">${nutrition.withinTargetDays}</div>
        <div class="kpi-foot">Within 10% of ${nutrition.calorieTarget} kcal</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Daily Calorie Intake vs ${nutrition.calorieTarget} kcal Target</div>
      ${renderNutritionCalorieChart(summary)}
      <div class="hm-legend" style="margin-top:6px;">
        <span>Dashed line = Daily Goal (${nutrition.calorieTarget} kcal)</span>
        <span>${
          nutrition.highestCalorieDay
            ? `Peak: ${nutrition.highestCalorieDay.date} (${nutrition.highestCalorieDay.calories} kcal) · Lowest: ${nutrition.lowestCalorieDay?.date} (${nutrition.lowestCalorieDay?.calories} kcal)`
            : 'No logged intake days in window'
        }</span>
      </div>
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0;">
        <div class="card-title">Caloric Share by Macronutrient</div>
        <div class="body-copy">
          Protein: <strong class="accent">${nutrition.macroSharePct.protein}%</strong> ·
          Carbs: <strong>${nutrition.macroSharePct.carbs}%</strong> ·
          Fats: <strong>${nutrition.macroSharePct.fats}%</strong>
        </div>
        <div class="progress-track">
          <div style="width:${nutrition.macroSharePct.protein}%;background:#E28BA4;"></div>
          <div style="width:${nutrition.macroSharePct.carbs}%;background:#B54B6B;"></div>
          <div style="width:${nutrition.macroSharePct.fats}%;background:#7E2F47;"></div>
        </div>
        <div class="hm-legend" style="margin-top:8px;">
          <span>Total Monthly Energy: ${nutrition.totalMonthlyCalories.toLocaleString()} kcal (${nutrition.savedDays} saved days)</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:0;">
        <div class="card-title">Weekday vs Weekend Adherence</div>
        <table>
          <colgroup><col style="width:40%"/><col style="width:30%"/><col style="width:30%"/></colgroup>
          <thead>
            <tr><th>Window</th><th class="num">Avg Kcal</th><th class="num">Avg Protein</th></tr>
          </thead>
          <tbody>
            <tr><td>Mon – Fri</td><td class="num">${nutrition.weekdayAvgKcal.toLocaleString()}</td><td class="num accent">${nutrition.weekdayAvgProteinG}g</td></tr>
            <tr><td>Sat – Sun</td><td class="num">${nutrition.weekendAvgKcal.toLocaleString()}</td><td class="num accent">${nutrition.weekendAvgProteinG}g</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ═══ PAGE 4: DIET & HABITS ═══ -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.diet}</div>
        <div>
          <div class="section-title">3. Diet Behavior & Campus Mess Choices</div>
          <div class="section-sub">Meal-slot consistency, skipped-meal patterns, off-menu extras, and top foods</div>
        </div>
      </div>
      <span class="pill">Mode: ${escapeHtml(diet.messPreference.toUpperCase())}</span>
    </div>

    <div class="grid-3 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Planned Mess Share</div>
        <div class="kpi-val">${100 - diet.extraCalorieSharePct}%</div>
        <div class="kpi-foot">${diet.plannedItemsCount} mess picks · ${diet.specialMessItemsSelected} Special Mess</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Off-Menu Extras Share</div>
        <div class="kpi-val">${diet.extraCalorieSharePct}%</div>
        <div class="kpi-foot">${diet.extraItemsCount} extra logs (${diet.extraCalories.toLocaleString()} kcal)</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Night Canteen Share</div>
        <div class="kpi-val">${diet.nightCanteenSharePct}%</div>
        <div class="kpi-foot">${diet.nightCanteenCalories.toLocaleString()} kcal late evening</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Meal-Slot Reliability Breakdown</div>
      <table>
        <colgroup>
          <col style="width:24%"/><col style="width:14%"/><col style="width:14%"/><col style="width:14%"/><col style="width:17%"/><col style="width:17%"/>
        </colgroup>
        <thead>
          <tr><th>Meal Slot</th><th class="num">Eaten</th><th class="num">Skipped</th><th class="num">Skip %</th><th class="num">Avg Kcal</th><th class="num">Avg Prot</th></tr>
        </thead>
        <tbody>
          ${diet.slotStats
            .map(
              (s) => `<tr>
                <td><strong>${escapeHtml(s.label)}</strong></td>
                <td class="num">${s.loggedDays}d</td>
                <td class="num muted">${s.skippedDays}d</td>
                <td class="num ${s.skipRatePct >= 25 ? 'accent' : 'muted'}">${s.skipRatePct}%</td>
                <td class="num">${s.avgCaloriesWhenEaten}</td>
                <td class="num accent">${s.avgProteinWhenEaten}g</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Top Consumed Foods (${escapeHtml(win.monthName)})</div>
      ${
        diet.topFoods.length === 0
          ? '<p class="empty-note">No individual food logs recorded this month.</p>'
          : `<table>
              <colgroup>
                <col style="width:42%"/><col style="width:14%"/><col style="width:14%"/><col style="width:15%"/><col style="width:15%"/>
              </colgroup>
              <thead>
                <tr><th>Food Item</th><th class="num">Times</th><th class="num">Portion</th><th class="num">Total Kcal</th><th class="num">Protein</th></tr>
              </thead>
              <tbody>
                ${diet.topFoods
                  .map(
                    (f) => `<tr>
                      <td>${escapeHtml(f.name)}${f.extraCount > 0 ? ' <span class="muted">(extra)</span>' : ''}</td>
                      <td class="num accent">${f.count}x</td>
                      <td class="num muted">${f.avgPortion}x</td>
                      <td class="num">${f.totalCalories.toLocaleString()}</td>
                      <td class="num">${f.totalProteinG}g</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
      }
    </div>
  </section>

  <!-- ═══ PAGE 5: TO-DO LISTS ═══ -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.tasks}</div>
        <div>
          <div class="section-title">4. To-Do Lists & Daily Execution</div>
          <div class="section-sub">Closure ratio, deadline timeliness, academic alignment, and weekday output</div>
        </div>
      </div>
      <span class="pill">${tasks.completedCount} / ${tasks.totalTasks} Closed</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Completion Rate</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot">${tasks.pendingCount} remaining open</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">On-Time Rate</div>
        <div class="kpi-val">${tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--'}</div>
        <div class="kpi-foot">${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Academic Linked</div>
        <div class="kpi-val">${tasks.academicCompletedCount} / ${tasks.academicLinkedCount}</div>
        <div class="kpi-foot">Timetable-linked tasks</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Scheduled / Timed</div>
        <div class="kpi-val">${tasks.timedCompletionRatePct !== null ? `${tasks.timedCompletionRatePct}%` : '--'}</div>
        <div class="kpi-foot">${tasks.timedTasksCount} time-slotted tasks</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Weekday Task Completion Pattern (Completed / Total)</div>
      ${renderTaskWeekdayChart(summary)}
    </div>

    <div class="card avoid-break">
      <div class="card-title">Carried-Over / Pending Tasks at Month-End</div>
      ${
        tasks.carriedOverSamples.length === 0
          ? '<p class="empty-note">Zero pending backlog items remained queued at the end of the month.</p>'
          : `<table>
              <colgroup><col style="width:12%"/><col style="width:88%"/></colgroup>
              <thead><tr><th>Status</th><th>Task Title</th></tr></thead>
              <tbody>
                ${tasks.carriedOverSamples
                  .map(
                    (txt) => `<tr><td class="accent">Open</td><td>${escapeHtml(txt)}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
      }
    </div>
  </section>

  <!-- ═══ PAGE 6: LAUNDRY + RECOMMENDATIONS TO THINK AGAIN ═══ -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.laundry}</div>
        <div>
          <div class="section-title">5. Laundry Cycle Summary</div>
          <div class="section-sub">Batch cadence, collection turnaround, and garment counts</div>
        </div>
      </div>
      <span class="pill">${laundry.totalBatches} Batches</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Total Garments</div>
        <div class="kpi-val">${laundry.totalClothes}</div>
        <div class="kpi-foot">${laundry.avgClothesPerBatch} avg per batch</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Collected</div>
        <div class="kpi-val">${laundry.receivedBatches}</div>
        <div class="kpi-foot">${laundry.pendingBatches} still uncollected</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Avg Turnaround</div>
        <div class="kpi-val">${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d` : '--'}</div>
        <div class="kpi-foot">${laundry.fastestTurnaroundDays !== null ? `Range: ${laundry.fastestTurnaroundDays}d–${laundry.slowestTurnaroundDays}d` : 'Awaiting return logs'}</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Top Item Category</div>
        <div class="kpi-val">${laundry.garmentBreakdown[0] ? escapeHtml(laundry.garmentBreakdown[0].category) : '--'}</div>
        <div class="kpi-foot">${laundry.garmentBreakdown[0] ? `${laundry.garmentBreakdown[0].count} items (${laundry.garmentBreakdown[0].sharePct}%)` : 'No items logged'}</div>
      </div>
    </div>

    ${
      laundry.garmentBreakdown.length > 0
        ? `<div class="card avoid-break">
            <div class="card-title">Garment Breakdown</div>
            <table>
              <colgroup><col style="width:52%"/><col style="width:24%"/><col style="width:24%"/></colgroup>
              <thead><tr><th>Category</th><th class="num">Count</th><th class="num">Share</th></tr></thead>
              <tbody>
                ${laundry.garmentBreakdown
                  .map(
                    (g) => `<tr><td>${escapeHtml(g.category)}</td><td class="num">${g.count}</td><td class="num accent">${g.sharePct}%</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : ''
    }

    <div class="section-head avoid-break" style="margin-top:14px;">
      <div class="section-title-wrap">
        <div class="icon-badge">${ICONS.compass}</div>
        <div>
          <div class="section-title">6. Review & Recommendations for ${escapeHtml(win.nextMonthName)}</div>
          <div class="section-sub">What worked, habits to reconsider before repeating, and calibrated targets</div>
        </div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Patterns That Worked Well</div>
      ${recommendations.strengths
        .map(
          (st) => `<div class="rec-card">
            <div class="rec-head">${ICONS.check}<span class="pill">${escapeHtml(st.category)}</span><span class="rec-title">${escapeHtml(st.title)}</span></div>
            <p class="body-copy">${escapeHtml(st.observation)}</p>
            <div class="rec-action">Keep doing: ${escapeHtml(st.actionStep)}</div>
          </div>`
        )
        .join('')}
    </div>

    <div class="card avoid-break">
      <div class="card-title">Things to Think Again Before Continuing ${escapeHtml(win.nextMonthName)}</div>
      ${recommendations.thinkAgain
        .map(
          (item) => `<div class="rec-card">
            <div class="rec-head">${ICONS.alert}<span class="pill">${escapeHtml(item.category)}</span><span class="rec-title">${escapeHtml(item.title)}</span></div>
            <p class="body-copy">${escapeHtml(item.observation)}</p>
            <div class="rec-action">Adjustment: ${escapeHtml(item.actionStep)}</div>
          </div>`
        )
        .join('')}
    </div>

    <div class="card avoid-break">
      <div class="card-title">Calibrated Targets for ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear}</div>
      <table>
        <colgroup><col style="width:22%"/><col style="width:28%"/><col style="width:27%"/><col style="width:23%"/></colgroup>
        <thead>
          <tr><th>Domain</th><th>Metric</th><th class="num">${escapeHtml(win.shortMonthName)} Actual</th><th class="num">${escapeHtml(win.nextMonthName)} Target</th></tr>
        </thead>
        <tbody>
          ${recommendations.nextMonthTargets
            .map(
              (t) => `<tr>
                <td><strong>${escapeHtml(t.domain)}</strong></td>
                <td class="muted">${escapeHtml(t.metric)}</td>
                <td class="num muted">${escapeHtml(t.lastMonthActual)}</td>
                <td class="num accent">${escapeHtml(t.nextMonthTarget)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div class="pdf-footer-sign">
        <span>Generated automatically by LifeOS for ${escapeHtml(recipient.email)}</span>
        <span>${escapeHtml(recipient.attachmentFilename)}</span>
      </div>
    </div>
  </section>

</body>
</html>`;
}
