import fs from 'node:fs';
import path from 'node:path';
import type { MonthlyAnalyticsSummary, RecommendationItem } from './types.ts';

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

function formatDateSpan(startDate: string, endDate: string, shortMonth: string, year: number): string {
  const sDay = startDate.slice(8, 10);
  const eDay = endDate.slice(8, 10);
  return `${sDay}–${eDay} ${shortMonth} ${year}`;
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
      // Fallback cleanly to system sans font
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
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M128 96h64v256h192v64H128V96z" fill="#0F172A"/><circle cx="384" cy="160" r="48" fill="#2563EB"/></svg>';
  return `data:image/svg+xml;base64,${Buffer.from(fallback, 'utf8').toString('base64')}`;
}

/** Crisp Sky/Ice-Blue SVG icons inside Obsidian Navy section boxes (zero emojis). */
const ICONS = {
  dumbbell:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  nutrition:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0-9-9"/><path d="M12 3v9l6.3 6.3"/></svg>',
  tasks:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8"/></svg>',
} as const;

function renderHeatmapGrid(summary: MonthlyAnalyticsSummary): string {
  const { dailyActivity } = summary;
  if (!dailyActivity.length) return '';

  const firstDow = dailyActivity[0].dayOfWeek;
  const monOffset = (firstDow + 6) % 7;
  const cells: string[] = [];

  for (let i = 0; i < monOffset; i++) {
    cells.push('<div class="hm-cell hm-empty"></div>');
  }

  for (const pt of dailyActivity) {
    const bgMap: Record<number, string> = {
      0: '#E2E8F0',
      1: '#DBEAFE',
      2: '#93C5FD',
      3: '#3B82F6',
      4: '#1D4ED8',
    };
    const textColor = pt.intensity >= 3 ? '#FFFFFF' : pt.intensity === 1 ? '#1E3A8A' : pt.intensity === 0 ? '#475569' : '#0F172A';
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
      <span>Module Key: G = Gym Workout · N = Nutrition Log · T = Task Closed · L = Laundry Batch</span>
      <span class="hm-scale">
        <span>Less</span>
        <i style="background:#E2E8F0"></i>
        <i style="background:#DBEAFE"></i>
        <i style="background:#93C5FD"></i>
        <i style="background:#3B82F6"></i>
        <i style="background:#1D4ED8"></i>
        <span>More</span>
      </span>
    </div>
  `;
}

function renderGymWeeklyChart(summary: MonthlyAnalyticsSummary): string {
  const weeks = summary.gym.weeklyBreakdown;
  const maxVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));

  const barWidth = 44;
  const gap = 36;
  const leftPad = 48;
  const svgW = leftPad + Math.max(1, weeks.length) * (barWidth + gap) + 18;
  const chartH = 88;
  const topPad = 20;

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const ly = topPad + chartH - Math.round(ratio * chartH);
      const val =
        summary.gym.totalTonnageKg > 0
          ? Math.round(maxVol * ratio).toLocaleString()
          : ratio === 0
          ? '0'
          : `${Math.round(ratio * 100)}%`;
      return `
        <line x1="${leftPad - 6}" y1="${ly}" x2="${svgW - 8}" y2="${ly}" stroke="#E2E8F0" stroke-width="1" ${ratio > 0 ? 'stroke-dasharray="3 3"' : ''}/>
        <text x="${leftPad - 10}" y="${ly + 3}" text-anchor="end" fill="#64748B" font-size="8">${val}</text>
      `;
    })
    .join('');

  const bars = weeks
    .map((w, idx) => {
      const x = leftPad + idx * (barWidth + gap);
      const h = w.tonnageKg > 0 ? Math.max(7, Math.round((w.tonnageKg / maxVol) * chartH)) : 3;
      const y = topPad + (chartH - h);
      const fill = w.tonnageKg > 0 ? 'url(#cobaltBarGrad)' : '#CBD5E1';
      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="5" fill="${fill}" />
        <text x="${x + barWidth / 2}" y="${y - 5}" text-anchor="middle" fill="${w.tonnageKg > 0 ? '#2563EB' : '#64748B'}" font-size="8.5" font-weight="700">${w.tonnageKg > 0 ? `${w.tonnageKg.toLocaleString()} kg` : '0'}</text>
        <text x="${x + barWidth / 2}" y="${topPad + chartH + 15}" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="600">${escapeHtml(w.weekLabel)} · ${w.sessions}x</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 24}" class="chart-svg">
      <defs>
        <linearGradient id="cobaltBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3B82F6"/>
          <stop offset="100%" stop-color="#1D4ED8"/>
        </linearGradient>
      </defs>
      ${gridLines}
      ${bars}
    </svg>
  `;
}

function renderNutritionCalorieChart(summary: MonthlyAnalyticsSummary): string {
  const series = summary.nutrition.dailySeries;
  const target = summary.nutrition.calorieTarget;
  const maxCal = Math.max(target * 1.25, ...series.map((d) => d.calories), 2200);

  const svgW = 540;
  const chartH = 88;
  const topPad = 12;
  const leftPad = 40;
  const usableW = svgW - leftPad - 10;
  const slotW = usableW / Math.max(1, series.length);
  const barW = Math.max(5, Math.min(11, slotW - 3));
  const targetY = topPad + chartH - Math.round((target / maxCal) * chartH);

  const bars = series
    .map((d, idx) => {
      const x = leftPad + idx * slotW + (slotW - barW) / 2;
      const h = d.hasLog ? Math.max(4, Math.round((d.calories / maxCal) * chartH)) : 3;
      const y = topPad + chartH - h;
      const fill = !d.hasLog
        ? '#CBD5E1'
        : d.calories > target * 1.1
        ? '#D97706'
        : d.calories < target * 0.8
        ? '#64748B'
        : '#2563EB';
      const showDayLabel = d.dayOfMonth === 1 || d.dayOfMonth % 5 === 0 || d.dayOfMonth === series.length;
      return `
        <rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${h}" rx="2" fill="${fill}" />
        ${
          showDayLabel
            ? `<text x="${(x + barW / 2).toFixed(1)}" y="${topPad + chartH + 13}" text-anchor="middle" fill="#64748B" font-size="8">${d.dayOfMonth}</text>`
            : ''
        }
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 20}" class="chart-svg">
      <line x1="${leftPad}" y1="${targetY}" x2="${svgW - 8}" y2="${targetY}" stroke="#2563EB" stroke-dasharray="4 3" stroke-width="1.1" />
      <text x="${leftPad - 5}" y="${targetY + 3}" text-anchor="end" fill="#2563EB" font-size="8" font-weight="700">${target}</text>
      <line x1="${leftPad}" y1="${topPad + chartH}" x2="${svgW - 8}" y2="${topPad + chartH}" stroke="#E2E8F0" stroke-width="1" />
      ${bars}
    </svg>
  `;
}

function renderTaskWeekdayChart(summary: MonthlyAnalyticsSummary): string {
  const days = summary.tasks.weekdayPattern;
  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const barW = 30;
  const gap = 34;
  const leftPad = 32;
  const chartH = 82;
  const topPad = 18;
  const svgW = leftPad + days.length * (barW + gap);

  const items = days
    .map((d, idx) => {
      const x = leftPad + idx * (barW + gap);
      const totalH = d.total > 0 ? Math.max(6, Math.round((d.total / maxTotal) * chartH)) : 3;
      const doneH = d.completed > 0 ? Math.max(5, Math.round((d.completed / maxTotal) * chartH)) : 0;
      const totalY = topPad + chartH - totalH;
      const doneY = topPad + chartH - doneH;
      return `
        <rect x="${x}" y="${totalY}" width="${barW}" height="${totalH}" rx="4" fill="#CBD5E1" />
        ${doneH > 0 ? `<rect x="${x}" y="${doneY}" width="${barW}" height="${doneH}" rx="4" fill="#2563EB" />` : ''}
        <text x="${x + barW / 2}" y="${totalY - 5}" text-anchor="middle" fill="${d.total > 0 ? '#2563EB' : '#64748B'}" font-size="7.8" font-weight="700">${d.completed}/${d.total} (${d.ratePct}%)</text>
        <text x="${x + barW / 2}" y="${topPad + chartH + 14}" text-anchor="middle" fill="#0F172A" font-size="8.5" font-weight="600">${escapeHtml(d.dayLabel.slice(0, 3))}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${svgW} ${topPad + chartH + 22}" class="chart-svg">
      <line x1="${leftPad - 10}" y1="${topPad + chartH}" x2="${svgW - 10}" y2="${topPad + chartH}" stroke="#E2E8F0" stroke-width="1"/>
      ${items}
    </svg>
  `;
}

function renderCoachBox(heading: string, item: RecommendationItem, tone: 'emerald' | 'amber'): string {
  const cls = tone === 'emerald' ? 'coach-emerald' : 'coach-amber';
  return `
    <div class="coach-box ${cls} avoid-break">
      <div class="coach-eyebrow">${escapeHtml(heading)}</div>
      <div class="coach-title">${escapeHtml(item.title)}</div>
      <div class="coach-obs">${escapeHtml(item.observation)}</div>
      <div class="coach-act">Next Step: ${escapeHtml(item.actionStep)}</div>
    </div>
  `;
}

export function renderMonthlyAnalyticsPdfHtml(summary: MonthlyAnalyticsSummary): string {
  const fontCss = loadEmbeddedFontCss();
  const logoUri = loadLogoSvgDataUri();
  const { recipient, window: win, weight, gym, nutrition, diet, tasks, laundry, recommendations } = summary;

  const dateSpanLabel = formatDateSpan(win.startDate, win.endDate, win.shortMonthName, win.year);

  const weightLine =
    weight.endWeightKg !== null
      ? `${weight.endWeightKg} kg${weight.deltaKg !== null ? ` (${formatSigned(weight.deltaKg, 'kg')})` : ''}`
      : 'No logs';
  const goalGapText =
    weight.remainingToGoalKg !== null
      ? `${Math.abs(weight.remainingToGoalKg)} kg to ${weight.goalWeightKg} kg goal`
      : weight.goalWeightKg
      ? `Target ${weight.goalWeightKg} kg`
      : 'No goal target set';

  const previewStrength = recommendations.strengths[0];
  const previewFocus = recommendations.thinkAgain[0];

  const topSplit = [...gym.splitBreakdown].sort((a, b) => b.adherencePct - a.adherencePct || b.tonnageKg - a.tonnageKg)[0];
  const top1RmEx = [...gym.topExercises].sort((a, b) => b.gain1RmKg - a.gain1RmKg || b.est1RmKg - a.est1RmKg)[0];
  const activeTaskDays = tasks.weekdayPattern.filter((d) => d.total > 0);
  const peakTaskDay = [...activeTaskDays].sort((a, b) => b.ratePct - a.ratePct || b.completed - a.completed)[0];
  const lagTaskDay = [...activeTaskDays].sort((a, b) => a.ratePct - b.ratePct || b.total - a.total)[0];
  const acadPct = tasks.academicLinkedCount > 0 ? Math.round((tasks.academicCompletedCount / tasks.academicLinkedCount) * 100) : 0;
  const persPct = tasks.personalCount > 0 ? Math.round((tasks.personalCompletedCount / tasks.personalCount) * 100) : 0;

  const totalMacroShare =
    Math.max(0, nutrition.macroSharePct.protein) +
    Math.max(0, nutrition.macroSharePct.carbs) +
    Math.max(0, nutrition.macroSharePct.fats);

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
  margin: 12mm 11mm 13mm 11mm;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
html, body {
  background-color: #FFFFFF;
  color: #334155;
  font-family: 'Google Sans Flex', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  font-variant-numeric: tabular-nums;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  font-size: 10px;
  line-height: 1.44;
  width: 100%;
  overflow-x: hidden;
}
.page-section {
  width: 100%;
}
.page-break {
  break-before: page;
  page-break-before: always;
}
.avoid-break {
  break-inside: avoid;
  page-break-inside: avoid;
}
.hero-header {
  background: #0F172A;
  border-radius: 14px;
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
  gap: 12px;
  min-width: 0;
}
.brand-logo-box {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.brand-logo-box img {
  width: 22px;
  height: 22px;
  display: block;
}
.hero-eyebrow {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #60A5FA;
}
.hero-title {
  font-size: 18px;
  font-weight: 700;
  color: #FFFFFF;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.hero-sub {
  font-size: 9.2px;
  color: #CBD5E1;
  margin-top: 2px;
}
.hero-meta {
  text-align: right;
  min-width: 0;
}
.hero-user {
  font-size: 11.5px;
  font-weight: 700;
  color: #FFFFFF;
}
.hero-email {
  font-size: 8.8px;
  color: #93C5FD;
  margin-top: 2px;
}
.card {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 11px;
  padding: 11px 13px;
  margin-bottom: 10px;
  width: 100%;
  min-width: 0;
  overflow: hidden;
}
.card-accent-left {
  border-left: 4px solid #2563EB;
}
.sub-tile {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-top: 3px solid #2563EB;
  border-radius: 10px;
  padding: 9px 11px;
  min-width: 0;
  overflow: hidden;
}
.tile-emerald { border-top-color: #059669; }
.tile-amber { border-top-color: #D97706; }
.tile-indigo { border-top-color: #4F46E5; }
.tile-slate { border-top-color: #64748B; }
.grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 10px;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 10px;
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}
.kpi-label {
  font-size: 7.4px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748B;
  margin-bottom: 4px;
}
.kpi-val {
  font-size: 14px;
  font-weight: 700;
  color: #0F172A;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.kpi-foot {
  font-size: 8.2px;
  color: #2563EB;
  font-weight: 600;
  margin-top: 3px;
}
.foot-emerald { color: #059669; }
.foot-amber { color: #D97706; }
.foot-indigo { color: #4F46E5; }
.foot-muted { color: #64748B; }
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  margin-bottom: 10px;
  border-bottom: 1px solid #E2E8F0;
}
.section-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.icon-box {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #0F172A;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.section-num {
  font-size: 7.4px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #2563EB;
}
.section-h2 {
  font-size: 13.5px;
  font-weight: 700;
  color: #0F172A;
  letter-spacing: -0.015em;
  line-height: 1.2;
}
.section-sub {
  font-size: 8.8px;
  color: #64748B;
}
.pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: #EFF6FF;
  color: #2563EB;
  font-size: 7.6px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.card-head-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 7px;
  gap: 8px;
}
.card-title {
  font-size: 8.2px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: #2563EB;
  margin-bottom: 6px;
}
.card-head-row .card-title {
  margin-bottom: 0;
}
.summary-copy {
  font-size: 9.8px;
  line-height: 1.5;
  color: #334155;
  overflow-wrap: anywhere;
}
.hm-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 4px;
  font-size: 7.6px;
  font-weight: 700;
  color: #64748B;
  text-align: center;
  text-transform: uppercase;
}
.hm-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.hm-cell {
  border-radius: 6px;
  height: 31px;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
}
.hm-empty {
  background: transparent;
}
.hm-day {
  font-size: 8.4px;
  font-weight: 700;
  line-height: 1;
}
.hm-tags {
  font-size: 7px;
  font-weight: 600;
  opacity: 0.9;
  line-height: 1;
}
.hm-legend {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 9px;
  font-size: 7.8px;
  color: #64748B;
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
.cal-key {
  display: inline-flex;
  gap: 10px;
  font-size: 7.6px;
  color: #64748B;
}
.cal-key span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.cal-key i {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
.macro-bar {
  display: flex;
  height: 11px;
  border-radius: 6px;
  overflow: hidden;
  background: #E2E8F0;
  margin: 7px 0 8px 0;
}
.macro-p { background: #2563EB; }
.macro-c { background: #059669; }
.macro-f { background: #D97706; }
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
th {
  text-align: left;
  font-size: 7.4px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748B;
  padding: 3px 5px 5px 0;
  border-bottom: 1px solid #E2E8F0;
}
td {
  font-size: 8.8px;
  color: #334155;
  padding: 5.5px 5px 5.5px 0;
  border-bottom: 1px solid #E2E8F0;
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
  color: #0F172A;
}
.accent-cell {
  color: #2563EB;
  font-weight: 700;
}
.coach-box {
  border-radius: 10px;
  padding: 10px 13px;
  margin-bottom: 0;
  min-width: 0;
  overflow: hidden;
}
.coach-emerald {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  border-left: 4px solid #059669;
}
.coach-amber {
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  border-left: 4px solid #D97706;
}
.coach-eyebrow {
  font-size: 7.4px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  margin-bottom: 3px;
}
.coach-emerald .coach-eyebrow, .coach-emerald .coach-act { color: #059669; }
.coach-amber .coach-eyebrow, .coach-amber .coach-act { color: #D97706; }
.coach-title {
  font-size: 10px;
  font-weight: 700;
  color: #0F172A;
  margin-bottom: 2px;
}
.coach-obs {
  font-size: 8.8px;
  color: #334155;
  line-height: 1.4;
  margin-bottom: 3px;
  overflow-wrap: anywhere;
}
.coach-act {
  font-size: 8.6px;
  font-weight: 700;
}
.rec-card {
  border-radius: 10px;
  padding: 11px 14px;
  margin-bottom: 10px;
  min-width: 0;
  overflow: hidden;
}
.rec-emerald {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  border-left: 4px solid #059669;
}
.rec-amber {
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  border-left: 4px solid #D97706;
}
.rec-item {
  padding: 6px 0;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
}
.rec-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.rec-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}
.rec-title {
  font-size: 9.6px;
  font-weight: 700;
  color: #0F172A;
}
.rec-badge {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 999px;
  padding: 1.5px 7px;
  font-size: 6.8px;
  font-weight: 700;
  color: #334155;
  white-space: nowrap;
}
.garment-row {
  margin-bottom: 7px;
}
.garment-top {
  display: flex;
  justify-content: space-between;
  font-size: 8.2px;
  margin-bottom: 3px;
}
.garment-track {
  height: 5px;
  border-radius: 3px;
  background: #E2E8F0;
  overflow: hidden;
}
.garment-fill {
  height: 100%;
  background: #2563EB;
}
.backlog-chip {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 8.2px;
  color: #334155;
  margin-bottom: 5px;
  overflow-wrap: anywhere;
}
.empty-note {
  font-size: 8.8px;
  color: #64748B;
  line-height: 1.45;
}
</style>
</head>
<body>

  <!-- PAGE 1: COVER BRIEF · 3x2 SCORECARD · ENGAGEMENT MATRIX · TOP HIGHLIGHTS -->
  <section class="page-section">
    <div class="hero-header avoid-break">
      <div class="brand-row">
        <div class="brand-logo-box"><img src="${logoUri}" alt="LifeOS" /></div>
        <div>
          <div class="hero-eyebrow">LifeOS · Executive Performance Dossier</div>
          <div class="hero-title">${escapeHtml(win.monthName)} ${win.year} Report</div>
          <div class="hero-sub">Reporting Window: ${escapeHtml(dateSpanLabel)}</div>
        </div>
      </div>
      <div class="hero-meta">
        <div class="hero-user">${escapeHtml(recipient.displayName)}</div>
        <div class="hero-email">${escapeHtml(recipient.email)}</div>
      </div>
    </div>

    <div class="card card-accent-left avoid-break">
      <div class="card-title">Executive Overview</div>
      <p class="summary-copy">${escapeHtml(recommendations.executiveSummary)}</p>
    </div>

    <div class="grid-3 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Active Consistency</div>
        <div class="kpi-val">${summary.overallActiveDays} / ${win.totalDays} days</div>
        <div class="kpi-foot">${summary.overallActivePct}% monthly presence</div>
      </div>
      <div class="sub-tile ${gym.adherencePct >= 70 ? 'tile-emerald' : 'tile-amber'}">
        <div class="kpi-label">Gym Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot ${gym.adherencePct >= 70 ? 'foot-emerald' : 'foot-amber'}">${gym.sessionsCompleted} of ${gym.expectedSessions} workouts · ${gym.totalTonnageKg.toLocaleString()} kg</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Daily Nutrition Avg</div>
        <div class="kpi-val">${nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories.toLocaleString()} kcal` : 'No logs'}</div>
        <div class="kpi-foot">${nutrition.avgDailyProteinG}g protein/day · ${nutrition.daysLogged}d</div>
      </div>
      <div class="sub-tile ${tasks.completionRatePct >= 70 ? 'tile-emerald' : 'tile-indigo'}">
        <div class="kpi-label">Task Execution</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot ${tasks.completionRatePct >= 70 ? 'foot-emerald' : 'foot-indigo'}">${tasks.completedCount} / ${tasks.totalTasks} closed · ${tasks.pendingCount} open</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Weight Trajectory</div>
        <div class="kpi-val">${escapeHtml(weightLine)}</div>
        <div class="kpi-foot foot-indigo">${escapeHtml(goalGapText)} (${weight.entriesCount} logs)</div>
      </div>
      <div class="sub-tile tile-slate">
        <div class="kpi-label">Laundry Operations</div>
        <div class="kpi-val">${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}</div>
        <div class="kpi-foot foot-muted">${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d turnaround` : `${laundry.pendingBatches} open`}</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-title">Daily Engagement Matrix · ${escapeHtml(win.monthName)} ${win.year}</div>
      ${renderHeatmapGrid(summary)}
    </div>

    ${
      previewStrength && previewFocus
        ? `<div class="grid-2 avoid-break" style="margin-bottom:0">
            <div class="coach-box coach-emerald">
              <div class="coach-eyebrow">Highlight · What Worked</div>
              <div class="coach-title">${escapeHtml(previewStrength.title)}</div>
              <div class="coach-obs" style="margin-bottom:0">${escapeHtml(previewStrength.actionStep)}</div>
            </div>
            <div class="coach-box coach-amber">
              <div class="coach-eyebrow">Priority · ${escapeHtml(win.nextMonthName)} Focus</div>
              <div class="coach-title">${escapeHtml(previewFocus.title)}</div>
              <div class="coach-obs" style="margin-bottom:0">${escapeHtml(previewFocus.actionStep)}</div>
            </div>
          </div>`
        : ''
    }
  </section>

  <!-- PAGE 2: TRAINING & STRENGTH PROGRESSION -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.dumbbell}</div>
        <div>
          <div class="section-num">Section 01</div>
          <h2 class="section-h2">Training &amp; Strength Progression</h2>
          <div class="section-sub">Weekly volume tonnage, split adherence, and estimated 1RM progression</div>
        </div>
      </div>
      <span class="pill">${gym.sessionsCompleted} Workouts Logged</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Total Tonnage</div>
        <div class="kpi-val">${gym.totalTonnageKg.toLocaleString()} kg</div>
        <div class="kpi-foot">${gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs prior month` : `Prior month: ${gym.prevMonthTonnageKg.toLocaleString()} kg`}</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Completed Volume</div>
        <div class="kpi-val">${gym.totalCompletedSets} sets</div>
        <div class="kpi-foot foot-indigo">${gym.totalReps.toLocaleString()} total reps completed</div>
      </div>
      <div class="sub-tile ${gym.adherencePct >= 70 ? 'tile-emerald' : 'tile-amber'}">
        <div class="kpi-label">Split Adherence</div>
        <div class="kpi-val">${gym.adherencePct}%</div>
        <div class="kpi-foot ${gym.adherencePct >= 70 ? 'foot-emerald' : 'foot-amber'}">${gym.sessionsCompleted} of ${gym.expectedSessions} planned splits</div>
      </div>
      <div class="sub-tile tile-slate">
        <div class="kpi-label">Avg Session Time</div>
        <div class="kpi-val">${gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--'}</div>
        <div class="kpi-foot foot-muted">${gym.prevMonthSessions} sessions in prior month</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-head-row">
        <div class="card-title">Weekly Tonnage (KG) &amp; Session Frequency</div>
        <span style="font-size:7.6px;color:#64748B;">W1–W5 progression</span>
      </div>
      ${renderGymWeeklyChart(summary)}
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Split Completion Breakdown</div>
        ${
          gym.splitBreakdown.length
            ? `<table>
                <thead><tr><th>Split Type</th><th class="num">Done</th><th class="num">Tonnage</th><th class="num">Rate</th></tr></thead>
                <tbody>
                  ${gym.splitBreakdown
                    .slice(0, 6)
                    .map(
                      (sp) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(sp.splitType, 16))}</td><td class="num">${sp.completedCount}/${sp.scheduledCount}</td><td class="num">${sp.tonnageKg.toLocaleString()}</td><td class="num accent-cell">${sp.adherencePct}%</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">No weekly split logs recorded in this month. Assign your Mon–Sun split in Gym settings to track adherence automatically.</p>`
        }
      </div>
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Top Strength Lifts (Est. 1RM)</div>
        ${
          gym.topExercises.length
            ? `<table>
                <thead><tr><th style="width:44%">Exercise</th><th class="num" style="width:22%">Best Set</th><th class="num" style="width:19%">1RM</th><th class="num" style="width:15%">Gain</th></tr></thead>
                <tbody>
                  ${gym.topExercises
                    .slice(0, 6)
                    .map(
                      (ex) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(ex.name, 22))}</td><td class="num">${ex.bestWeightKg}×${ex.bestReps}</td><td class="num accent-cell">${ex.est1RmKg}</td><td class="num">${ex.gain1RmKg > 0 ? `+${ex.gain1RmKg}` : '--'}</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">Complete weighted working sets inside your active workout tracker to compute estimated 1RM progression here.</p>`
        }
      </div>
    </div>

    <div class="grid-3 avoid-break" style="margin-top:10px;margin-bottom:0">
      <div class="sub-tile">
        <div class="kpi-label">Month-over-Month</div>
        <div class="kpi-val">${gym.sessionsCompleted} vs ${gym.prevMonthSessions} sess.</div>
        <div class="kpi-foot">${gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} volume shift` : `${gym.totalTonnageKg.toLocaleString()} kg lifted`}</div>
      </div>
      <div class="sub-tile tile-emerald">
        <div class="kpi-label">Strongest Split</div>
        <div class="kpi-val">${topSplit ? escapeHtml(clampLabel(topSplit.splitType, 16)) : 'Unscheduled'}</div>
        <div class="kpi-foot foot-emerald">${topSplit ? `${topSplit.adherencePct}% adherence · ${topSplit.tonnageKg.toLocaleString()} kg` : 'Set weekly split in Gym'}</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Peak 1RM Leader</div>
        <div class="kpi-val">${top1RmEx ? `${top1RmEx.est1RmKg} kg` : '--'}</div>
        <div class="kpi-foot foot-indigo">${top1RmEx ? `${escapeHtml(clampLabel(top1RmEx.name, 20))} (${top1RmEx.gain1RmKg > 0 ? `+${top1RmEx.gain1RmKg} kg` : 'baseline'})` : 'Log sets to measure 1RM'}</div>
      </div>
    </div>

    <div style="margin-top:10px">
      ${renderCoachBox(
        'Training Coach Insight & Action',
        recommendations.domainCoaching.gym,
        gym.sessionsCompleted > 0 && gym.adherencePct >= 70 ? 'emerald' : 'amber'
      )}
    </div>
  </section>

  <!-- PAGE 3: NUTRITION, MACROS & MESS ADHERENCE -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.nutrition}</div>
        <div>
          <div class="section-num">Section 02</div>
          <h2 class="section-h2">Nutrition, Macros &amp; Mess Discipline</h2>
          <div class="section-sub">Calorie intake consistency, protein attainment, and ${escapeHtml(diet.messPreference.toUpperCase())} mess meal patterns</div>
        </div>
      </div>
      <span class="pill">${nutrition.daysLogged}/${win.totalDays} Days Logged</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile">
        <div class="kpi-label">Daily Avg Calories</div>
        <div class="kpi-val">${nutrition.avgDailyCalories.toLocaleString()} kcal</div>
        <div class="kpi-foot">Target ${nutrition.calorieTarget} (${formatSigned(nutrition.avgVarianceKcal)})</div>
      </div>
      <div class="sub-tile ${nutrition.proteinTargetHitPct >= 60 ? 'tile-emerald' : 'tile-amber'}">
        <div class="kpi-label">Protein Attainment</div>
        <div class="kpi-val">${nutrition.avgDailyProteinG}g / day</div>
        <div class="kpi-foot ${nutrition.proteinTargetHitPct >= 60 ? 'foot-emerald' : 'foot-amber'}">${nutrition.proteinTargetHitPct}% hit &gt;= ${nutrition.proteinTargetG}g goal</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Macro Split (P/C/F)</div>
        <div class="kpi-val">${nutrition.macroSharePct.protein}/${nutrition.macroSharePct.carbs}/${nutrition.macroSharePct.fats}%</div>
        <div class="kpi-foot foot-indigo">${nutrition.avgDailyCarbsG}g C · ${nutrition.avgDailyFatsG}g F avg</div>
      </div>
      <div class="sub-tile ${diet.extraCalorieSharePct > 25 ? 'tile-amber' : 'tile-emerald'}">
        <div class="kpi-label">Mess vs Extras</div>
        <div class="kpi-val">${100 - diet.extraCalorieSharePct}% / ${diet.extraCalorieSharePct}%</div>
        <div class="kpi-foot ${diet.extraCalorieSharePct > 25 ? 'foot-amber' : 'foot-emerald'}">Night Canteen: ${diet.nightCanteenSharePct}% share</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-head-row">
        <div class="card-title">Daily Calorie Trend vs ${nutrition.calorieTarget} Kcal Target</div>
        <div class="cal-key">
          <span><i style="background:#2563EB"></i>On Target</span>
          <span><i style="background:#D97706"></i>&gt;110%</span>
          <span><i style="background:#64748B"></i>&lt;80%</span>
        </div>
      </div>
      ${renderNutritionCalorieChart(summary)}
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Macro Energy Distribution</div>
        <div class="macro-bar">
          ${
            totalMacroShare > 0
              ? `<div class="macro-p" style="width:${nutrition.macroSharePct.protein}%"></div>
                 <div class="macro-c" style="width:${nutrition.macroSharePct.carbs}%"></div>
                 <div class="macro-f" style="width:${nutrition.macroSharePct.fats}%"></div>`
              : ''
          }
        </div>
        <div style="font-size:8.4px;font-weight:600;color:#334155;">
          Protein ${nutrition.macroSharePct.protein}% (${nutrition.avgDailyProteinG}g) · Carbs ${nutrition.macroSharePct.carbs}% (${nutrition.avgDailyCarbsG}g) · Fats ${nutrition.macroSharePct.fats}% (${nutrition.avgDailyFatsG}g)
        </div>
      </div>
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Weekday vs Weekend Comparison</div>
        <div style="font-size:12px;font-weight:700;color:#0F172A;margin-top:4px;margin-bottom:4px;">
          ${nutrition.weekdayAvgKcal} / ${nutrition.weekendAvgKcal} kcal
        </div>
        <div style="font-size:8.2px;color:#64748B;">
          Protein: ${nutrition.weekdayAvgProteinG}g weekday vs ${nutrition.weekendAvgProteinG}g weekend
        </div>
      </div>
    </div>

    <div class="grid-2 avoid-break" style="margin-top:10px">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Meal-Slot Discipline</div>
        <table>
          <thead><tr><th>Meal Slot</th><th class="num">Log / Skip</th><th class="num">Avg Kcal (P)</th></tr></thead>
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
                <thead><tr><th>Food Item (* Extra)</th><th class="num">Freq</th><th class="num">Protein</th></tr></thead>
                <tbody>
                  ${diet.topFoods
                    .slice(0, 5)
                    .map(
                      (f) =>
                        `<tr><td class="strong">${escapeHtml(clampLabel(`${f.name}${f.extraCount > 0 ? ' *' : ''}`, 26))}</td><td class="num">${f.count}x</td><td class="num accent-cell">${f.totalProteinG}g</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : `<p class="empty-note">No meal items logged this month.</p>`
        }
      </div>
    </div>

    <div style="margin-top:10px">
      ${renderCoachBox(
        'Nutrition & Diet Coach Insight',
        recommendations.domainCoaching.nutrition,
        nutrition.proteinTargetHitPct >= 60 && diet.extraCalorieSharePct <= 25 ? 'emerald' : 'amber'
      )}
    </div>
  </section>

  <!-- PAGE 4: TASK EXECUTION & DAILY LOGISTICS -->
  <section class="page-section page-break">
    <div class="section-head avoid-break">
      <div class="section-title-group">
        <div class="icon-box">${ICONS.tasks}</div>
        <div>
          <div class="section-num">Section 03</div>
          <h2 class="section-h2">Task Execution &amp; Daily Logistics</h2>
          <div class="section-sub">To-Do closure cadence, academic vs personal balance, and laundry turnaround</div>
        </div>
      </div>
      <span class="pill">${tasks.completedCount}/${tasks.totalTasks} Closed</span>
    </div>

    <div class="grid-4 avoid-break">
      <div class="sub-tile ${tasks.completionRatePct >= 70 ? 'tile-emerald' : 'tile-indigo'}">
        <div class="kpi-label">Task Completion</div>
        <div class="kpi-val">${tasks.completionRatePct}%</div>
        <div class="kpi-foot ${tasks.completionRatePct >= 70 ? 'foot-emerald' : 'foot-indigo'}">${tasks.completedCount} closed · ${tasks.pendingCount} pending</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">On-Time Rate</div>
        <div class="kpi-val">${tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--'}</div>
        <div class="kpi-foot">${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Academic / Personal</div>
        <div class="kpi-val">${tasks.academicCompletedCount}/${tasks.academicLinkedCount} · ${tasks.personalCompletedCount}/${tasks.personalCount}</div>
        <div class="kpi-foot foot-indigo">Timed rate: ${tasks.timedCompletionRatePct !== null ? `${tasks.timedCompletionRatePct}%` : '--'}</div>
      </div>
      <div class="sub-tile tile-slate">
        <div class="kpi-label">Laundry Turnaround</div>
        <div class="kpi-val">${laundry.totalBatches} Batches</div>
        <div class="kpi-foot foot-muted">${laundry.totalClothes} items · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : `${laundry.pendingBatches} open`}</div>
      </div>
    </div>

    <div class="card avoid-break">
      <div class="card-head-row">
        <div class="card-title">Weekday Task Closure Cadence (Mon–Sun)</div>
        <span style="font-size:7.6px;color:#64748B;">Completed vs scheduled tasks</span>
      </div>
      ${renderTaskWeekdayChart(summary)}
    </div>

    <div class="grid-2 avoid-break">
      <div class="card" style="margin-bottom:0">
        <div class="card-title">Laundry Logistics &amp; Garment Mix</div>
        <p style="font-size:8.6px;color:#334155;margin-bottom:4px;">
          ${laundry.receivedBatches} received · ${laundry.pendingBatches} open · ${laundry.totalClothes} garments (${laundry.avgClothesPerBatch}/batch)
        </p>
        <p style="font-size:8px;font-weight:600;color:#64748B;margin-bottom:10px;">
          ${
            laundry.avgTurnaroundDays !== null
              ? `Avg ${laundry.avgTurnaroundDays}d · Fastest ${laundry.fastestTurnaroundDays ?? '--'}d · Slowest ${laundry.slowestTurnaroundDays ?? '--'}d`
              : 'No completed turnaround intervals recorded'
          }
        </p>
        ${
          laundry.garmentBreakdown.length
            ? laundry.garmentBreakdown
                .slice(0, 4)
                .map(
                  (g) => `
                  <div class="garment-row">
                    <div class="garment-top">
                      <span class="strong">${escapeHtml(g.category)}</span>
                      <span class="accent-cell">${g.count} (${g.sharePct}%)</span>
                    </div>
                    <div class="garment-track"><div class="garment-fill" style="width:${g.sharePct}%"></div></div>
                  </div>`
                )
                .join('')
            : `<p class="empty-note">Zero laundry garments logged during this reporting window.</p>`
        }
      </div>

      <div class="card" style="margin-bottom:0">
        <div class="card-title">Carried-Over &amp; Open Watchlist</div>
        <p style="font-size:8.6px;color:#334155;margin-bottom:10px;">
          ${tasks.overduePendingCount} overdue · ${tasks.timedTasksCount} time-scheduled tasks
        </p>
        ${
          tasks.carriedOverSamples.length
            ? tasks.carriedOverSamples
                .slice(0, 4)
                .map((txt) => `<div class="backlog-chip">• ${escapeHtml(clampLabel(txt, 44))}</div>`)
                .join('')
            : `<div class="coach-box coach-emerald">
                <div class="coach-title">${tasks.totalTasks > 0 ? 'Zero Carried-Over Backlog' : 'No Open Tasks Pending'}</div>
                <div class="coach-obs" style="margin-bottom:0">${
                  tasks.totalTasks > 0
                    ? 'Every queued item was resolved before month-end.'
                    : 'Add daily priority tasks to track closure trends.'
                }</div>
              </div>`
        }
      </div>
    </div>

    <div class="grid-3 avoid-break" style="margin-top:10px;margin-bottom:0">
      <div class="sub-tile tile-emerald">
        <div class="kpi-label">Peak Productivity</div>
        <div class="kpi-val">${peakTaskDay ? `${escapeHtml(peakTaskDay.dayLabel)} (${peakTaskDay.ratePct}%)` : '--'}</div>
        <div class="kpi-foot foot-emerald">${lagTaskDay && peakTaskDay && lagTaskDay.dayLabel !== peakTaskDay.dayLabel ? `Bottleneck: ${escapeHtml(lagTaskDay.dayLabel)} (${lagTaskDay.ratePct}%)` : 'Consistent across weekdays'}</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label">Focus Allocation</div>
        <div class="kpi-val">${acadPct}% Acad · ${persPct}% Pers</div>
        <div class="kpi-foot foot-indigo">${tasks.academicLinkedCount} academic · ${tasks.personalCount} personal tasks</div>
      </div>
      <div class="sub-tile">
        <div class="kpi-label">Logistics Speed</div>
        <div class="kpi-val">${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : 'Pending'}</div>
        <div class="kpi-foot">${laundry.avgClothesPerBatch} garments avg per batch</div>
      </div>
    </div>

    <div style="margin-top:10px">
      ${renderCoachBox(
        'Execution & Logistics Coach Insight',
        recommendations.domainCoaching.execution,
        tasks.totalTasks > 0 && tasks.completionRatePct >= 70 && laundry.pendingBatches === 0 ? 'emerald' : 'amber'
      )}
    </div>
  </section>

  <!-- PAGE 5: PERSONALIZED RECOMMENDATIONS & NEXT-MONTH BLUEPRINT -->
  <section class="page-section page-break">
    <div class="hero-header avoid-break" style="padding:13px 18px;margin-bottom:11px;">
      <div>
        <div class="hero-eyebrow">Section 04 · Strategic Action Plan</div>
        <div class="hero-title" style="font-size:15.5px;">Recommendations &amp; ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear} Blueprint</div>
      </div>
    </div>

    <div class="rec-card rec-emerald avoid-break">
      <div class="card-title" style="color:#059669;">Maintain · Strengths &amp; Momentum</div>
      ${recommendations.strengths
        .slice(0, 3)
        .map(
          (item) => `
          <div class="rec-item">
            <div class="rec-top">
              <div class="rec-title">${escapeHtml(item.title)}</div>
              <span class="rec-badge">${escapeHtml(item.category)}</span>
            </div>
            <div class="coach-obs">${escapeHtml(item.observation)}</div>
            <div class="coach-act" style="color:#059669;">Keep: ${escapeHtml(item.actionStep)}</div>
          </div>`
        )
        .join('')}
    </div>

    <div class="rec-card rec-amber avoid-break">
      <div class="card-title" style="color:#D97706;">Adjust · ${escapeHtml(win.nextMonthName)} Priorities</div>
      ${recommendations.thinkAgain
        .slice(0, 4)
        .map(
          (item) => `
          <div class="rec-item">
            <div class="rec-top">
              <div class="rec-title">${escapeHtml(item.title)}</div>
              <span class="rec-badge">${escapeHtml(item.category)}</span>
            </div>
            <div class="coach-obs">${escapeHtml(item.observation)}</div>
            <div class="coach-act" style="color:#D97706;">Action: ${escapeHtml(item.actionStep)}</div>
          </div>`
        )
        .join('')}
    </div>

    <div class="card avoid-break">
      <div class="card-title">Calibrated Benchmarks · ${escapeHtml(win.nextMonthName)} ${win.nextMonthYear}</div>
      <table>
        <thead>
          <tr>
            <th style="width:22%">Domain</th>
            <th style="width:28%">Benchmark</th>
            <th class="num" style="width:26%">${escapeHtml(win.shortMonthName)} Actual</th>
            <th class="num" style="width:24%">${escapeHtml(win.nextMonthName)} Target</th>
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

    <div class="grid-3 avoid-break" style="margin-bottom:0">
      <div class="sub-tile">
        <div class="kpi-label" style="color:#2563EB;">01 · Morning Anchor</div>
        <div style="font-size:8.4px;color:#334155;line-height:1.42;">${escapeHtml(recommendations.operatingPlaybook.morningAnchor)}</div>
      </div>
      <div class="sub-tile tile-emerald">
        <div class="kpi-label" style="color:#059669;">02 · Training Cadence</div>
        <div style="font-size:8.4px;color:#334155;line-height:1.42;">${escapeHtml(recommendations.operatingPlaybook.trainingCadence)}</div>
      </div>
      <div class="sub-tile tile-indigo">
        <div class="kpi-label" style="color:#4F46E5;">03 · Evening Reset</div>
        <div style="font-size:8.4px;color:#334155;line-height:1.42;">${escapeHtml(recommendations.operatingPlaybook.eveningReset)}</div>
      </div>
    </div>
  </section>

</body>
</html>`;
}
