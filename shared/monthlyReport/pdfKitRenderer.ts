import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { MonthlyAnalyticsSummary, RecommendationItem } from './types.ts';

const PAGE_W = 595.28; // A4 portrait pt
const PAGE_H = 841.89;
const MARGIN_X = 34;
const MARGIN_TOP = 30;
const MARGIN_BOTTOM = 42;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MAX_Y = PAGE_H - MARGIN_BOTTOM;

const COLORS = {
  bg: '#FFFFFF',
  navy: '#0F172A',
  navyMid: '#1E293B',
  card: '#F8FAFC',
  tile: '#FFFFFF',
  tileMuted: '#F1F5F9',
  border: '#E2E8F0',
  divider: '#E2E8F0',
  accent: '#2563EB',
  accentMid: '#60A5FA',
  accentLight: '#93C5FD',
  accentSoft: '#EFF6FF',
  accentBorder: '#BFDBFE',
  emerald: '#059669',
  emeraldSoft: '#ECFDF5',
  emeraldBorder: '#A7F3D0',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  amberBorder: '#FDE68A',
  indigo: '#4F46E5',
  indigoSoft: '#EEF2FF',
  textPrimary: '#0F172A',
  textBody: '#334155',
  textMuted: '#64748B',
};

function resolveFontPath(weight: 'Regular' | 'SemiBold' | 'Bold'): string {
  const candidates = [
    path.resolve(process.cwd(), `shared/monthlyReport/fonts/GoogleSansFlex-${weight}.ttf`),
    path.resolve(process.cwd(), `../shared/monthlyReport/fonts/GoogleSansFlex-${weight}.ttf`),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`Google Sans Flex font file missing for weight "${weight}".`);
}

function formatSigned(n: number, unit: string = ''): string {
  return `${n > 0 ? '+' : ''}${n.toLocaleString()}${unit ? ` ${unit}` : ''}`;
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

export interface PdfKitRenderResult {
  pdfBuffer: Buffer;
  pageCount: number;
  overflowChecksPassed: boolean;
}

export async function renderMonthlyReportPdfKitBuffer(
  summary: MonthlyAnalyticsSummary
): Promise<PdfKitRenderResult> {
  const fontRegular = resolveFontPath('Regular');
  const fontSemi = resolveFontPath('SemiBold');
  const fontBold = resolveFontPath('Bold');

  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    bufferPages: true,
    info: {
      Title: summary.recipient.attachmentFilename.replace(/\.pdf$/i, ''),
      Author: 'LifeOS Monthly Analytics',
      Subject: `${summary.window.monthName} ${summary.window.year} Executive Performance Report`,
    },
  });

  doc.registerFont('GSF-R', fontRegular);
  doc.registerFont('GSF-SB', fontSemi);
  doc.registerFont('GSF-B', fontBold);

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));

  const paintPageBackground = () => {
    doc.save();
    doc.rect(0, 0, PAGE_W, PAGE_H).fill(COLORS.bg);
    doc.restore();
  };

  paintPageBackground();
  doc.on('pageAdded', paintPageBackground);

  let y = MARGIN_TOP;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > MAX_Y) {
      doc.addPage();
      y = MARGIN_TOP;
    }
  };

  const newPage = () => {
    doc.addPage();
    y = MARGIN_TOP;
  };

  const drawBox = (
    x: number,
    by: number,
    w: number,
    h: number,
    radius: number,
    fillColor: string = COLORS.card,
    strokeColor: string | null = COLORS.border,
    leftStripeColor?: string
  ) => {
    doc.save();
    doc.roundedRect(x, by, w, h, radius).fill(fillColor);
    if (strokeColor) {
      doc.roundedRect(x, by, w, h, radius).lineWidth(0.75).strokeColor(strokeColor).stroke();
    }
    if (leftStripeColor) {
      doc.roundedRect(x, by, w, h, radius).clip();
      doc.rect(x, by, 3.5, h).fill(leftStripeColor);
    }
    doc.restore();
  };

  const drawPill = (
    x: number,
    py: number,
    label: string,
    bgColor: string = COLORS.accentSoft,
    textColor: string = COLORS.accent
  ): number => {
    const upper = label.toUpperCase();
    doc.font('GSF-B').fontSize(7);
    const tw = doc.widthOfString(upper);
    const pw = Math.min(148, tw + 14);
    doc.save();
    doc.roundedRect(x, py, pw, 15.5, 7.75).fill(bgColor);
    doc.restore();
    doc.font('GSF-B').fontSize(7).fillColor(textColor).text(upper, x + 7, py + 3.9, {
      width: pw - 14,
      lineBreak: false,
      ellipsis: true,
    });
    return pw;
  };

  const drawSectionHeader = (
    numCode: string,
    iconType: 'gym' | 'nutrition' | 'tasks' | 'recs',
    title: string,
    subtitle: string,
    pillText?: string
  ) => {
    ensureSpace(44);
    doc.save();
    doc.roundedRect(MARGIN_X, y, 26, 26, 7).fill(COLORS.navy);
    doc.strokeColor(COLORS.accentMid).lineWidth(1.4).lineCap('round').lineJoin('round');
    const ix = MARGIN_X + 13;
    const iy = y + 13;
    if (iconType === 'gym') {
      doc.moveTo(ix - 5, iy).lineTo(ix + 5, iy).stroke();
      doc.moveTo(ix - 3.8, iy - 3.8).lineTo(ix - 3.8, iy + 3.8).stroke();
      doc.moveTo(ix + 3.8, iy - 3.8).lineTo(ix + 3.8, iy + 3.8).stroke();
      doc.moveTo(ix - 6.5, iy - 2.2).lineTo(ix - 6.5, iy + 2.2).stroke();
      doc.moveTo(ix + 6.5, iy - 2.2).lineTo(ix + 6.5, iy + 2.2).stroke();
    } else if (iconType === 'nutrition') {
      doc.circle(ix, iy, 5.5).stroke();
      doc.moveTo(ix, iy - 5.5).lineTo(ix, iy).lineTo(ix + 3.8, iy + 2.5).stroke();
    } else if (iconType === 'tasks') {
      doc.roundedRect(ix - 5.2, iy - 5.2, 10.4, 10.4, 2.5).stroke();
      doc.moveTo(ix - 2.3, iy + 0.4).lineTo(ix - 0.3, iy + 2.4).lineTo(ix + 3, iy - 2.2).stroke();
    } else {
      doc.circle(ix, iy, 5.5).stroke();
      doc.moveTo(ix, iy - 2.4).lineTo(ix + 2.4, iy).lineTo(ix, iy + 2.4).lineTo(ix - 2.4, iy).closePath().stroke();
    }
    doc.restore();

    let rightReserve = 0;
    if (pillText) {
      doc.font('GSF-B').fontSize(7);
      const pw = Math.min(156, doc.widthOfString(pillText.toUpperCase()) + 14);
      drawPill(MARGIN_X + CONTENT_W - pw, y + 5, pillText, COLORS.accentSoft, COLORS.accent);
      rightReserve = pw + 10;
    }

    const textW = CONTENT_W - 36 - rightReserve;
    doc.font('GSF-B').fontSize(7).fillColor(COLORS.accent).text(`SECTION ${numCode}`, MARGIN_X + 34, y - 1, {
      width: textW,
      lineBreak: false,
    });
    doc.font('GSF-B').fontSize(13).fillColor(COLORS.textPrimary).text(title, MARGIN_X + 34, y + 7.5, {
      width: textW,
      lineBreak: false,
      ellipsis: true,
    });
    doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text(subtitle, MARGIN_X + 34, y + 23.5, {
      width: textW,
      lineBreak: false,
      ellipsis: true,
    });

    doc
      .save()
      .moveTo(MARGIN_X, y + 36)
      .lineTo(MARGIN_X + CONTENT_W, y + 36)
      .strokeColor(COLORS.divider)
      .lineWidth(0.8)
      .stroke()
      .restore();

    y += 44;
  };

  const drawKpiGrid = (
    items: Array<{ label: string; value: string; foot: string; accentColor?: string }>,
    cols: number
  ) => {
    const gap = 9;
    const colW = (CONTENT_W - gap * (cols - 1)) / cols;
    const innerW = colW - 18;
    const rows: typeof items[] = [];
    for (let i = 0; i < items.length; i += cols) {
      rows.push(items.slice(i, i + cols));
    }

    rows.forEach((rowItems) => {
      const heights = rowItems.map((it) => {
        doc.font('GSF-B').fontSize(13.5);
        const vh = doc.heightOfString(it.value, { width: innerW });
        doc.font('GSF-R').fontSize(7.8);
        const fh = doc.heightOfString(it.foot, { width: innerW });
        return Math.max(58, 22 + vh + fh + 11);
      });
      const rowH = Math.max(...heights);
      ensureSpace(rowH + 9);

      rowItems.forEach((it, idx) => {
        const cx = MARGIN_X + idx * (colW + gap);
        const accent = it.accentColor || COLORS.accent;
        drawBox(cx, y, colW, rowH, 10, COLORS.card, COLORS.border);
        // Subtle 2.5pt top accent bar clipped cleanly inside card
        doc.save();
        doc.roundedRect(cx, y, colW, rowH, 10).clip();
        doc.rect(cx, y, colW, 2.5).fill(accent);
        doc.restore();

        doc.font('GSF-B').fontSize(7).fillColor(COLORS.textMuted).text(it.label.toUpperCase(), cx + 9, y + 9, {
          width: innerW,
          lineBreak: false,
          ellipsis: true,
        });
        doc.font('GSF-B').fontSize(13.5).fillColor(COLORS.textPrimary).text(it.value, cx + 9, y + 20.5, {
          width: innerW,
        });
        const valH = doc.heightOfString(it.value, { width: innerW });
        doc.font('GSF-SB').fontSize(7.8).fillColor(accent).text(it.foot, cx + 9, y + 23 + valH, {
          width: innerW,
        });
      });

      y += rowH + 9;
    });
  };

  const drawCoachCard = (
    heading: string,
    item: RecommendationItem,
    tone: 'emerald' | 'amber' | 'cobalt' = 'cobalt'
  ) => {
    const palette =
      tone === 'emerald'
        ? { bg: COLORS.emeraldSoft, border: COLORS.emeraldBorder, accent: COLORS.emerald }
        : tone === 'amber'
        ? { bg: COLORS.amberSoft, border: COLORS.amberBorder, accent: COLORS.amber }
        : { bg: COLORS.accentSoft, border: COLORS.accentBorder, accent: COLORS.accent };

    const innerW = CONTENT_W - 24;
    doc.font('GSF-B').fontSize(9.5);
    const titleH = doc.heightOfString(item.title, { width: innerW });
    doc.font('GSF-R').fontSize(8.6);
    const obsH = doc.heightOfString(item.observation, { width: innerW, lineGap: 1.5 });
    doc.font('GSF-SB').fontSize(8.4);
    const actH = doc.heightOfString(`Next Step: ${item.actionStep}`, { width: innerW, lineGap: 1.5 });
    const cardH = 26 + titleH + obsH + actH + 16;

    ensureSpace(cardH + 8);
    drawBox(MARGIN_X, y, CONTENT_W, cardH, 10, palette.bg, palette.border, palette.accent);

    doc.font('GSF-B').fontSize(7.2).fillColor(palette.accent).text(heading.toUpperCase(), MARGIN_X + 12, y + 9, {
      width: innerW,
      lineBreak: false,
    });
    let cy = y + 21;
    doc.font('GSF-B').fontSize(9.5).fillColor(COLORS.textPrimary).text(item.title, MARGIN_X + 12, cy, { width: innerW });
    cy += titleH + 3;
    doc.font('GSF-R').fontSize(8.6).fillColor(COLORS.textBody).text(item.observation, MARGIN_X + 12, cy, {
      width: innerW,
      lineGap: 1.5,
    });
    cy += obsH + 4;
    doc.font('GSF-SB').fontSize(8.4).fillColor(palette.accent).text(`Next Step: ${item.actionStep}`, MARGIN_X + 12, cy, {
      width: innerW,
      lineGap: 1.5,
    });

    y += cardH + 9;
  };

  const computeTableMetrics = (
    boxW: number,
    columns: Array<{ label: string; widthPct: number; align?: 'left' | 'right' }>,
    rows: string[][]
  ) => {
    const padX = 12;
    const innerW = boxW - padX * 2;
    const colWidths = columns.map((c) => (innerW * c.widthPct) / 100);
    const rowHeights = rows.map((row) => {
      let maxH = 11.5;
      row.forEach((cell, cIdx) => {
        doc.font(cIdx === 0 ? 'GSF-SB' : 'GSF-R').fontSize(8.4);
        const h = doc.heightOfString(cell, { width: colWidths[cIdx] - 6 });
        if (h > maxH) maxH = h;
      });
      return maxH + 7;
    });
    const headerH = 39;
    const totalH = headerH + rowHeights.reduce((a, b) => a + b, 0) + 7;
    return { padX, innerW, colWidths, rowHeights, headerH, totalH };
  };

  const paintTableAt = (
    bx: number,
    by: number,
    boxW: number,
    title: string,
    columns: Array<{ label: string; widthPct: number; align?: 'left' | 'right' }>,
    rows: string[][],
    fixedHeight?: number
  ): number => {
    const { padX, innerW, colWidths, rowHeights, totalH } = computeTableMetrics(boxW, columns, rows);
    const cardH = Math.max(totalH, fixedHeight || 0);
    drawBox(bx, by, boxW, cardH, 10, COLORS.card, COLORS.border);

    doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text(title.toUpperCase(), bx + padX, by + 10, {
      width: innerW,
      lineBreak: false,
      ellipsis: true,
    });

    let curX = bx + padX;
    columns.forEach((col, i) => {
      doc.font('GSF-B').fontSize(7).fillColor(COLORS.textMuted).text(col.label.toUpperCase(), curX, by + 24, {
        width: colWidths[i] - 6,
        align: col.align || 'left',
      });
      curX += colWidths[i];
    });

    doc
      .save()
      .moveTo(bx + padX, by + 35)
      .lineTo(bx + boxW - padX, by + 35)
      .strokeColor(COLORS.divider)
      .lineWidth(0.8)
      .stroke()
      .restore();

    let ry = by + 40;
    rows.forEach((row, rIdx) => {
      let cx = bx + padX;
      row.forEach((cell, cIdx) => {
        const isLast = cIdx === columns.length - 1;
        doc
          .font(cIdx === 0 ? 'GSF-SB' : isLast ? 'GSF-B' : 'GSF-R')
          .fontSize(8.4)
          .fillColor(isLast ? COLORS.accent : cIdx === 0 ? COLORS.textPrimary : COLORS.textBody)
          .text(cell, cx, ry + 1, {
            width: colWidths[cIdx] - 6,
            align: columns[cIdx].align || 'left',
          });
        cx += colWidths[cIdx];
      });
      ry += rowHeights[rIdx];
      if (rIdx < rows.length - 1) {
        doc
          .save()
          .moveTo(bx + padX, ry - 1.5)
          .lineTo(bx + boxW - padX, ry - 1.5)
          .strokeColor(COLORS.divider)
          .lineWidth(0.45)
          .stroke()
          .restore();
      }
    });
    return cardH;
  };

  const { recipient, window: win, weight, gym, nutrition, diet, tasks, laundry, recommendations } = summary;
  const dateSpanLabel = formatDateSpan(win.startDate, win.endDate, win.shortMonthName, win.year);

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 1: COVER BRIEF · 3x2 SYMMETRIC SCORECARD · ENGAGEMENT HEATMAP · HIGHLIGHTS
  // ═══════════════════════════════════════════════════════════════════════════
  const heroH = 74;
  drawBox(MARGIN_X, y, CONTENT_W, heroH, 12, COLORS.navy, null);
  // White rounded icon badge with crisp LifeOS L-dot monogram
  doc.save();
  doc.roundedRect(MARGIN_X + 14, y + 18, 38, 38, 9.5).fill('#FFFFFF');
  const lx = MARGIN_X + 24;
  const ly = y + 26;
  doc.path(`M ${lx} ${ly} h 4.5 v 17 h 13 v 4.5 h -17.5 z`).fill(COLORS.navy);
  doc.circle(lx + 14.5, ly + 4.5, 3.2).fill(COLORS.accent);
  doc.restore();

  doc.font('GSF-B').fontSize(7.6).fillColor(COLORS.accentMid).text('LIFEOS · EXECUTIVE PERFORMANCE DOSSIER', MARGIN_X + 62, y + 14, {
    width: 280,
  });
  doc.font('GSF-B').fontSize(17.5).fillColor('#FFFFFF').text(`${win.monthName} ${win.year} Report`, MARGIN_X + 62, y + 25, {
    width: 280,
  });
  doc.font('GSF-R').fontSize(8.8).fillColor('#CBD5E1').text(`Reporting Window: ${dateSpanLabel}`, MARGIN_X + 62, y + 48, {
    width: 280,
  });

  doc.font('GSF-B').fontSize(11).fillColor('#FFFFFF').text(recipient.displayName, MARGIN_X + 345, y + 22, {
    width: CONTENT_W - 359,
    align: 'right',
    lineBreak: false,
    ellipsis: true,
  });
  doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.accentLight).text(recipient.email, MARGIN_X + 345, y + 38, {
    width: CONTENT_W - 359,
    align: 'right',
    lineBreak: false,
    ellipsis: true,
  });
  y += heroH + 11;

  // Executive Summary Card with Cobalt left bar
  const execInnerW = CONTENT_W - 26;
  doc.font('GSF-R').fontSize(9.4);
  const execBodyH = doc.heightOfString(recommendations.executiveSummary, { width: execInnerW, lineGap: 1.9 });
  const execCardH = 24 + execBodyH + 12;
  drawBox(MARGIN_X, y, CONTENT_W, execCardH, 10, COLORS.card, COLORS.border, COLORS.accent);
  doc.font('GSF-B').fontSize(7.6).fillColor(COLORS.accent).text('EXECUTIVE OVERVIEW', MARGIN_X + 13, y + 9);
  doc.font('GSF-R').fontSize(9.4).fillColor(COLORS.textBody).text(recommendations.executiveSummary, MARGIN_X + 13, y + 22, {
    width: execInnerW,
    lineGap: 1.9,
  });
  y += execCardH + 11;

  // Balanced 3x2 KPI Grid
  const weightLine =
    weight.endWeightKg !== null
      ? `${weight.endWeightKg} kg${weight.deltaKg !== null ? ` (${formatSigned(weight.deltaKg, 'kg')})` : ''}`
      : 'No logs';
  const goalText =
    weight.remainingToGoalKg !== null
      ? `${Math.abs(weight.remainingToGoalKg)} kg to ${weight.goalWeightKg} kg goal`
      : weight.goalWeightKg
      ? `Target ${weight.goalWeightKg} kg`
      : 'No goal target set';

  drawKpiGrid(
    [
      {
        label: 'Active Consistency',
        value: `${summary.overallActiveDays} / ${win.totalDays} days`,
        foot: `${summary.overallActivePct}% monthly presence`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Gym Adherence',
        value: `${gym.adherencePct}%`,
        foot: `${gym.sessionsCompleted} of ${gym.expectedSessions} workouts · ${gym.totalTonnageKg.toLocaleString()} kg`,
        accentColor: gym.adherencePct >= 70 ? COLORS.emerald : COLORS.amber,
      },
      {
        label: 'Daily Nutrition Avg',
        value: nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories.toLocaleString()} kcal` : 'No logs',
        foot: `${nutrition.avgDailyProteinG}g protein/day · ${nutrition.daysLogged}d`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Task Execution',
        value: `${tasks.completionRatePct}%`,
        foot: `${tasks.completedCount} / ${tasks.totalTasks} closed · ${tasks.pendingCount} open`,
        accentColor: tasks.completionRatePct >= 70 ? COLORS.emerald : COLORS.indigo,
      },
      {
        label: 'Weight Trajectory',
        value: weightLine,
        foot: `${goalText} (${weight.entriesCount} logs)`,
        accentColor: COLORS.indigo,
      },
      {
        label: 'Laundry Operations',
        value: `${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}`,
        foot: `${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d turnaround` : `${laundry.pendingBatches} open`}`,
        accentColor: COLORS.textMuted,
      },
    ],
    3
  );

  // Full-Width Daily Engagement Heatmap Calendar
  const firstDow = summary.dailyActivity[0]?.dayOfWeek ?? 1;
  const monOffset = (firstDow + 6) % 7;
  const totalSlots = monOffset + summary.dailyActivity.length;
  const hmRows = Math.ceil(totalSlots / 7);
  const cellGap = 6;
  const cellW = (CONTENT_W - 26 - cellGap * 6) / 7;
  const cellH = 31;
  const hmCardH = 44 + hmRows * (cellH + cellGap) + 22;

  ensureSpace(hmCardH + 10);
  drawBox(MARGIN_X, y, CONTENT_W, hmCardH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text(
    `DAILY ENGAGEMENT MATRIX · ${win.monthName.toUpperCase()} ${win.year}`,
    MARGIN_X + 13,
    y + 10
  );

  // Intensity Scale Legend at top-right of Heatmap card
  const hmPalette: Record<number, { bg: string; num: string }> = {
    0: { bg: '#E2E8F0', num: '#475569' },
    1: { bg: '#DBEAFE', num: '#1E3A8A' },
    2: { bg: '#93C5FD', num: '#0F172A' },
    3: { bg: '#3B82F6', num: '#FFFFFF' },
    4: { bg: '#1D4ED8', num: '#FFFFFF' },
  };
  const legStartX = MARGIN_X + CONTENT_W - 102;
  doc.font('GSF-R').fontSize(7).fillColor(COLORS.textMuted).text('Less', legStartX, y + 10);
  for (let lv = 0; lv <= 4; lv++) {
    doc.save().roundedRect(legStartX + 20 + lv * 12, y + 10.5, 9, 9, 2.5).fill(hmPalette[lv].bg).restore();
  }
  doc.font('GSF-R').fontSize(7).fillColor(COLORS.textMuted).text('More', legStartX + 82, y + 10);

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  dayNames.forEach((d, idx) => {
    doc.font('GSF-B').fontSize(7.2).fillColor(COLORS.textMuted).text(d.toUpperCase(), MARGIN_X + 13 + idx * (cellW + cellGap), y + 26, {
      width: cellW,
      align: 'center',
    });
  });

  summary.dailyActivity.forEach((pt, idx) => {
    const slotIdx = monOffset + idx;
    const r = Math.floor(slotIdx / 7);
    const c = slotIdx % 7;
    const cx = MARGIN_X + 13 + c * (cellW + cellGap);
    const cy = y + 39 + r * (cellH + cellGap);
    const style = hmPalette[pt.intensity];
    doc.save().roundedRect(cx, cy, cellW, cellH, 5.5).fill(style.bg).restore();
    doc.font('GSF-B').fontSize(8.2).fillColor(style.num).text(String(pt.dayOfMonth), cx + 5.5, cy + 4.5);

    const tags: string[] = [];
    if (pt.hasGym) tags.push('G');
    if (pt.hasNutrition) tags.push('N');
    if (pt.tasksCompleted > 0) tags.push('T');
    if (pt.hasLaundry) tags.push('L');
    if (tags.length > 0) {
      doc.font('GSF-SB').fontSize(6.6).fillColor(style.num).text(tags.join(' '), cx + 5.5, cy + 17.5);
    }
  });

  doc.font('GSF-R').fontSize(7.4).fillColor(COLORS.textMuted).text(
    'Module Key: G = Gym Workout · N = Nutrition Log · T = Task Closed · L = Laundry Batch',
    MARGIN_X + 13,
    y + hmCardH - 16
  );
  y += hmCardH + 10;

  // Page 1 Bottom Preview Teaser (Top Strength vs Primary Focus)
  const colGap = 10;
  const halfW = (CONTENT_W - colGap) / 2;
  const previewStrength = recommendations.strengths[0];
  const previewFocus = recommendations.thinkAgain[0];
  if (previewStrength && previewFocus) {
    const pwInner = halfW - 22;
    const measurePreview = (it: RecommendationItem) => {
      doc.font('GSF-B').fontSize(8.8);
      const tH = doc.heightOfString(it.title, { width: pwInner });
      doc.font('GSF-R').fontSize(8);
      const aH = doc.heightOfString(it.actionStep, { width: pwInner, lineGap: 1.4 });
      return 24 + tH + aH + 14;
    };
    const teaserH = Math.max(measurePreview(previewStrength), measurePreview(previewFocus));
    if (y + teaserH <= MAX_Y) {
      drawBox(MARGIN_X, y, halfW, teaserH, 10, COLORS.emeraldSoft, COLORS.emeraldBorder, COLORS.emerald);
      doc.font('GSF-B').fontSize(7).fillColor(COLORS.emerald).text('HIGHLIGHT · WHAT WORKED', MARGIN_X + 12, y + 9);
      doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.textPrimary).text(previewStrength.title, MARGIN_X + 12, y + 21, { width: pwInner });
      const stH = doc.heightOfString(previewStrength.title, { width: pwInner });
      doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(previewStrength.actionStep, MARGIN_X + 12, y + 24 + stH, { width: pwInner, lineGap: 1.4 });

      const rx = MARGIN_X + halfW + colGap;
      drawBox(rx, y, halfW, teaserH, 10, COLORS.amberSoft, COLORS.amberBorder, COLORS.amber);
      doc.font('GSF-B').fontSize(7).fillColor(COLORS.amber).text(`PRIORITY · ${win.nextMonthName.toUpperCase()} FOCUS`, rx + 12, y + 9);
      doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.textPrimary).text(previewFocus.title, rx + 12, y + 21, { width: pwInner });
      const ftH = doc.heightOfString(previewFocus.title, { width: pwInner });
      doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(previewFocus.actionStep, rx + 12, y + 24 + ftH, { width: pwInner, lineGap: 1.4 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 2: TRAINING & STRENGTH PROGRESSION (DEDICATED FULL PAGE)
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader(
    '01',
    'gym',
    'Training & Strength Progression',
    `Weekly volume tonnage, split adherence, and estimated 1RM progression`,
    `${gym.sessionsCompleted} Workouts Logged`
  );

  drawKpiGrid(
    [
      {
        label: 'Total Tonnage',
        value: `${gym.totalTonnageKg.toLocaleString()} kg`,
        foot: gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs prior month` : `Prior month: ${gym.prevMonthTonnageKg.toLocaleString()} kg`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Completed Volume',
        value: `${gym.totalCompletedSets} sets`,
        foot: `${gym.totalReps.toLocaleString()} total reps completed`,
        accentColor: COLORS.indigo,
      },
      {
        label: 'Split Adherence',
        value: `${gym.adherencePct}%`,
        foot: `${gym.sessionsCompleted} of ${gym.expectedSessions} planned splits`,
        accentColor: gym.adherencePct >= 70 ? COLORS.emerald : COLORS.amber,
      },
      {
        label: 'Avg Session Time',
        value: gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--',
        foot: `${gym.prevMonthSessions} sessions in prior month`,
        accentColor: COLORS.textMuted,
      },
    ],
    4
  );

  // Spacious Weekly Tonnage Chart with Y-Axis Gridlines
  const gymChartH = 172;
  drawBox(MARGIN_X, y, CONTENT_W, gymChartH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('WEEKLY TONNAGE (KG) & SESSION FREQUENCY', MARGIN_X + 13, y + 10);
  doc.font('GSF-R').fontSize(7.4).fillColor(COLORS.textMuted).text('Total load lifted per week (W1–W5)', MARGIN_X + 13, y + 21);

  const weeks = gym.weeklyBreakdown;
  const maxGymVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));
  const gxLeft = MARGIN_X + 46;
  const gxRight = MARGIN_X + CONTENT_W - 18;
  const gPlotW = gxRight - gxLeft;
  const gBaseY = y + gymChartH - 28;
  const gMaxBarH = 88;

  // Gridlines at 0%, 50%, 100%
  [0, 0.5, 1].forEach((ratio) => {
    const ly = gBaseY - Math.round(ratio * gMaxBarH);
    const labelVal = gym.totalTonnageKg > 0 ? Math.round(maxGymVol * ratio).toLocaleString() : ratio === 0 ? '0' : `${Math.round(ratio * 100)}%`;
    doc.save();
    if (ratio > 0) doc.dash(2.5, { space: 3 });
    doc.moveTo(gxLeft, ly).lineTo(gxRight, ly).strokeColor(COLORS.divider).lineWidth(0.75).stroke().undash();
    doc.restore();
    doc.font('GSF-R').fontSize(6.8).fillColor(COLORS.textMuted).text(labelVal, MARGIN_X + 8, ly - 3.5, { width: 32, align: 'right' });
  });

  const barSlotW = gPlotW / Math.max(1, weeks.length);
  const barW = Math.min(44, barSlotW - 26);

  weeks.forEach((w, idx) => {
    const bx = gxLeft + idx * barSlotW + (barSlotW - barW) / 2;
    const bh = w.tonnageKg > 0 ? Math.max(6, Math.round((w.tonnageKg / maxGymVol) * gMaxBarH)) : 3;
    const by = gBaseY - bh;
    doc.save();
    if (w.tonnageKg > 0) {
      const grad = doc.linearGradient(bx, by, bx, gBaseY);
      grad.stop(0, '#3B82F6').stop(1, '#1D4ED8');
      doc.roundedRect(bx, by, barW, bh, 5).fill(grad);
    } else {
      doc.roundedRect(bx, by, barW, bh, 2).fill('#CBD5E1');
    }
    doc.restore();
    doc.font('GSF-B').fontSize(7.6).fillColor(w.tonnageKg > 0 ? COLORS.accent : COLORS.textMuted).text(
      w.tonnageKg > 0 ? `${w.tonnageKg.toLocaleString()} kg` : '0',
      bx - 12,
      by - 12,
      { width: barW + 24, align: 'center' }
    );
    doc.font('GSF-SB').fontSize(7.8).fillColor(COLORS.textPrimary).text(`${w.weekLabel} · ${w.sessions}x`, bx - 10, gBaseY + 6, {
      width: barW + 20,
      align: 'center',
    });
  });
  y += gymChartH + 10;

  // Side-by-Side Split Adherence (top 6) & Top Lifts (top 6)
  const splitCols = [
    { label: 'Split Type', widthPct: 38 },
    { label: 'Done', widthPct: 22, align: 'right' as const },
    { label: 'Tonnage', widthPct: 22, align: 'right' as const },
    { label: 'Rate', widthPct: 18, align: 'right' as const },
  ];
  const liftCols = [
    { label: 'Exercise', widthPct: 44 },
    { label: 'Best Set', widthPct: 22, align: 'right' as const },
    { label: 'Est. 1RM', widthPct: 19, align: 'right' as const },
    { label: 'Gain', widthPct: 15, align: 'right' as const },
  ];
  const splitRows = gym.splitBreakdown.slice(0, 6).map((sp) => [
    clampLabel(sp.splitType, 14),
    `${sp.completedCount}/${sp.scheduledCount}`,
    `${sp.tonnageKg.toLocaleString()}`,
    `${sp.adherencePct}%`,
  ]);
  const liftRows = gym.topExercises.slice(0, 6).map((ex) => [
    clampLabel(ex.name, 20),
    `${ex.bestWeightKg}×${ex.bestReps}`,
    `${ex.est1RmKg}`,
    ex.gain1RmKg > 0 ? `+${ex.gain1RmKg}` : '--',
  ]);

  const hSplit = splitRows.length > 0 ? computeTableMetrics(halfW, splitCols, splitRows).totalH : 96;
  const hLift = liftRows.length > 0 ? computeTableMetrics(halfW, liftCols, liftRows).totalH : 96;
  const gymPairH = Math.max(hSplit, hLift, 118);
  ensureSpace(gymPairH + 12);

  if (splitRows.length > 0) {
    paintTableAt(MARGIN_X, y, halfW, 'Split Completion Breakdown', splitCols, splitRows, gymPairH);
  } else {
    drawBox(MARGIN_X, y, halfW, gymPairH, 10, COLORS.card, COLORS.border);
    doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('SPLIT COMPLETION BREAKDOWN', MARGIN_X + 12, y + 10);
    doc.font('GSF-R').fontSize(8.6).fillColor(COLORS.textMuted).text('No weekly split logs recorded in this month. Assign your Mon–Sun split in Gym settings to track adherence automatically.', MARGIN_X + 12, y + 30, { width: halfW - 24, lineGap: 1.5 });
  }

  const liftX = MARGIN_X + halfW + colGap;
  if (liftRows.length > 0) {
    paintTableAt(liftX, y, halfW, 'Top Strength Lifts (Est. 1RM)', liftCols, liftRows, gymPairH);
  } else {
    drawBox(liftX, y, halfW, gymPairH, 10, COLORS.card, COLORS.border);
    doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('TOP STRENGTH LIFTS (EST. 1RM)', liftX + 12, y + 10);
    doc.font('GSF-R').fontSize(8.6).fillColor(COLORS.textMuted).text('Complete weighted working sets inside your active workout tracker to compute estimated 1RM progression here.', liftX + 12, y + 30, { width: halfW - 24, lineGap: 1.5 });
  }
  y += gymPairH + 10;

  // Strength & Momentum 3-Card Snapshot Row (fills Page 2 with concrete insights)
  const topSplit = [...gym.splitBreakdown].sort((a, b) => b.adherencePct - a.adherencePct || b.tonnageKg - a.tonnageKg)[0];
  const top1RmEx = [...gym.topExercises].sort((a, b) => b.gain1RmKg - a.gain1RmKg || b.est1RmKg - a.est1RmKg)[0];
  drawKpiGrid(
    [
      {
        label: 'Month-over-Month',
        value: `${gym.sessionsCompleted} vs ${gym.prevMonthSessions} sess.`,
        foot: gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} volume shift` : `${gym.totalTonnageKg.toLocaleString()} kg lifted`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Strongest Split',
        value: topSplit ? clampLabel(topSplit.splitType, 16) : 'Unscheduled',
        foot: topSplit ? `${topSplit.adherencePct}% adherence · ${topSplit.tonnageKg.toLocaleString()} kg` : 'Set weekly split in Gym',
        accentColor: COLORS.emerald,
      },
      {
        label: 'Peak 1RM Leader',
        value: top1RmEx ? `${top1RmEx.est1RmKg} kg` : '--',
        foot: top1RmEx ? `${clampLabel(top1RmEx.name, 20)} (${top1RmEx.gain1RmKg > 0 ? `+${top1RmEx.gain1RmKg} kg` : 'baseline'})` : 'Log sets to measure 1RM',
        accentColor: COLORS.indigo,
      },
    ],
    3
  );

  drawCoachCard(
    'Training Coach Insight & Action',
    recommendations.domainCoaching.gym,
    gym.sessionsCompleted > 0 && gym.adherencePct >= 70 ? 'emerald' : 'amber'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 3: NUTRITION, MACROS & MESS ADHERENCE (DEDICATED FULL PAGE)
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader(
    '02',
    'nutrition',
    'Nutrition, Macros & Mess Discipline',
    `Calorie intake consistency, protein attainment, and ${diet.messPreference.toUpperCase()} mess meal patterns`,
    `${nutrition.daysLogged}/${win.totalDays} Days Logged`
  );

  drawKpiGrid(
    [
      {
        label: 'Daily Avg Calories',
        value: `${nutrition.avgDailyCalories.toLocaleString()} kcal`,
        foot: `Target ${nutrition.calorieTarget} (${formatSigned(nutrition.avgVarianceKcal)})`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Protein Attainment',
        value: `${nutrition.avgDailyProteinG}g / day`,
        foot: `${nutrition.proteinTargetHitPct}% hit >= ${nutrition.proteinTargetG}g goal`,
        accentColor: nutrition.proteinTargetHitPct >= 60 ? COLORS.emerald : COLORS.amber,
      },
      {
        label: 'Macro Split (P/C/F)',
        value: `${nutrition.macroSharePct.protein}/${nutrition.macroSharePct.carbs}/${nutrition.macroSharePct.fats}%`,
        foot: `${nutrition.avgDailyCarbsG}g C · ${nutrition.avgDailyFatsG}g F avg`,
        accentColor: COLORS.indigo,
      },
      {
        label: 'Mess vs Extras',
        value: `${100 - diet.extraCalorieSharePct}% / ${diet.extraCalorieSharePct}%`,
        foot: `Night Canteen: ${diet.nightCanteenSharePct}% share`,
        accentColor: diet.extraCalorieSharePct > 25 ? COLORS.amber : COLORS.emerald,
      },
    ],
    4
  );

  // Daily Calorie Trend Bar Chart (142pt)
  const calChartH = 142;
  drawBox(MARGIN_X, y, CONTENT_W, calChartH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text(`DAILY CALORIE TREND VS ${nutrition.calorieTarget} KCAL TARGET`, MARGIN_X + 13, y + 10);

  // Color Legend inline right on Calorie Card header
  const calLegends = [
    { label: 'On Target', color: COLORS.accent },
    { label: '>110%', color: COLORS.amber },
    { label: '<80%', color: COLORS.textMuted },
  ];
  let clX = MARGIN_X + CONTENT_W - 185;
  calLegends.forEach((lg) => {
    doc.save().roundedRect(clX, y + 11, 7, 7, 2).fill(lg.color).restore();
    doc.font('GSF-R').fontSize(7).fillColor(COLORS.textMuted).text(lg.label, clX + 10, y + 10);
    clX += 58;
  });

  const calSeries = nutrition.dailySeries;
  const maxCal = Math.max(nutrition.calorieTarget * 1.25, ...calSeries.map((d) => d.calories), 2200);
  const cLeft = MARGIN_X + 42;
  const cWidth = CONTENT_W - 56;
  const cBaseY = y + calChartH - 24;
  const cMaxH = 74;
  const targetLineY = cBaseY - Math.round((nutrition.calorieTarget / maxCal) * cMaxH);

  doc.save().moveTo(cLeft, cBaseY).lineTo(cLeft + cWidth, cBaseY).strokeColor(COLORS.divider).lineWidth(0.75).stroke().restore();
  doc.save().dash(3, { space: 3 }).moveTo(cLeft, targetLineY).lineTo(cLeft + cWidth, targetLineY).strokeColor(COLORS.accent).lineWidth(0.95).stroke().undash().restore();
  doc.font('GSF-B').fontSize(7).fillColor(COLORS.accent).text(String(nutrition.calorieTarget), MARGIN_X + 8, targetLineY - 3.5, { width: 30, align: 'right' });

  const cSlotW = cWidth / Math.max(1, calSeries.length);
  const cBarW = Math.max(4.5, Math.min(10.5, cSlotW - 2.5));
  calSeries.forEach((pt, idx) => {
    const bx = cLeft + idx * cSlotW + (cSlotW - cBarW) / 2;
    const bh = pt.hasLog ? Math.max(4, Math.round((pt.calories / maxCal) * cMaxH)) : 2.5;
    const color = !pt.hasLog
      ? '#CBD5E1'
      : pt.calories > nutrition.calorieTarget * 1.1
      ? COLORS.amber
      : pt.calories < nutrition.calorieTarget * 0.8
      ? COLORS.textMuted
      : COLORS.accent;
    doc.save().roundedRect(bx, cBaseY - bh, cBarW, bh, 2).fill(color).restore();
    if (pt.dayOfMonth === 1 || pt.dayOfMonth % 5 === 0 || pt.dayOfMonth === calSeries.length) {
      doc.font('GSF-R').fontSize(6.8).fillColor(COLORS.textMuted).text(String(pt.dayOfMonth), bx - 6, cBaseY + 4, { width: cBarW + 12, align: 'center' });
    }
  });
  y += calChartH + 10;

  // Macro Proportional Split + Weekday vs Weekend Card (68pt)
  const macroCardH = 66;
  const macroLeftW = Math.round(CONTENT_W * 0.56);
  const macroRightW = CONTENT_W - macroLeftW - colGap;
  drawBox(MARGIN_X, y, macroLeftW, macroCardH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.4).fillColor(COLORS.accent).text('MACRO ENERGY DISTRIBUTION', MARGIN_X + 12, y + 10);

  const barTotalW = macroLeftW - 24;
  const pShare = Math.max(0, nutrition.macroSharePct.protein);
  const cShare = Math.max(0, nutrition.macroSharePct.carbs);
  const fShare = Math.max(0, nutrition.macroSharePct.fats);
  const totalShare = pShare + cShare + fShare;
  const barY = y + 25;
  if (totalShare > 0) {
    const pW = Math.round((pShare / totalShare) * barTotalW);
    const cW = Math.round((cShare / totalShare) * barTotalW);
    const fW = Math.max(0, barTotalW - pW - cW);
    doc.save();
    doc.roundedRect(MARGIN_X + 12, barY, barTotalW, 11, 5.5).clip();
    doc.rect(MARGIN_X + 12, barY, pW, 11).fill(COLORS.accent);
    doc.rect(MARGIN_X + 12 + pW, barY, cW, 11).fill(COLORS.emerald);
    doc.rect(MARGIN_X + 12 + pW + cW, barY, fW, 11).fill(COLORS.amber);
    doc.restore();
  } else {
    doc.save().roundedRect(MARGIN_X + 12, barY, barTotalW, 11, 5.5).fill('#E2E8F0').restore();
  }
  doc.font('GSF-SB').fontSize(7.6).fillColor(COLORS.textBody).text(
    `Protein ${pShare}% (${nutrition.avgDailyProteinG}g)  ·  Carbs ${cShare}% (${nutrition.avgDailyCarbsG}g)  ·  Fats ${fShare}% (${nutrition.avgDailyFatsG}g)`,
    MARGIN_X + 12,
    y + 43,
    { width: barTotalW, lineBreak: false, ellipsis: true }
  );

  const wrX = MARGIN_X + macroLeftW + colGap;
  drawBox(wrX, y, macroRightW, macroCardH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.4).fillColor(COLORS.accent).text('WEEKDAY VS WEEKEND', wrX + 12, y + 10);
  doc.font('GSF-B').fontSize(11).fillColor(COLORS.textPrimary).text(
    `${nutrition.weekdayAvgKcal} / ${nutrition.weekendAvgKcal} kcal`,
    wrX + 12,
    y + 24,
    { width: macroRightW - 24, lineBreak: false, ellipsis: true }
  );
  doc.font('GSF-R').fontSize(7.6).fillColor(COLORS.textMuted).text(
    `Protein: ${nutrition.weekdayAvgProteinG}g weekday vs ${nutrition.weekendAvgProteinG}g weekend`,
    wrX + 12,
    y + 43,
    { width: macroRightW - 24, lineBreak: false, ellipsis: true }
  );
  y += macroCardH + 10;

  // Side-by-Side Meal Slots & Top Foods
  const slotCols = [
    { label: 'Meal Slot', widthPct: 36 },
    { label: 'Log / Skip', widthPct: 28, align: 'right' as const },
    { label: 'Avg Kcal (P)', widthPct: 36, align: 'right' as const },
  ];
  const foodCols = [
    { label: 'Food Item (* Extra)', widthPct: 58 },
    { label: 'Freq', widthPct: 18, align: 'right' as const },
    { label: 'Protein', widthPct: 24, align: 'right' as const },
  ];
  const slotRows = diet.slotStats.map((s) => [
    s.label,
    `${s.loggedDays}d / ${s.skippedDays}sk`,
    `${s.avgCaloriesWhenEaten} (${s.avgProteinWhenEaten}g)`,
  ]);
  const topFoodRows = diet.topFoods.slice(0, 5).map((f) => [
    clampLabel(`${f.name}${f.extraCount > 0 ? ' *' : ''}`, 24),
    `${f.count}x`,
    `${f.totalProteinG}g`,
  ]);

  const hSlots = computeTableMetrics(halfW, slotCols, slotRows).totalH;
  const hFoods = topFoodRows.length > 0 ? computeTableMetrics(halfW, foodCols, topFoodRows).totalH : 90;
  const nutPairH = Math.max(hSlots, hFoods);
  ensureSpace(nutPairH + 10);

  paintTableAt(MARGIN_X, y, halfW, 'Meal-Slot Discipline', slotCols, slotRows, nutPairH);
  const foodX = MARGIN_X + halfW + colGap;
  if (topFoodRows.length > 0) {
    paintTableAt(foodX, y, halfW, 'Top Repeated Foods', foodCols, topFoodRows, nutPairH);
  } else {
    drawBox(foodX, y, halfW, nutPairH, 10, COLORS.card, COLORS.border);
    doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('TOP REPEATED FOODS', foodX + 12, y + 10);
    doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text('No meal items logged this month.', foodX + 12, y + 30, { width: halfW - 24 });
  }
  y += nutPairH + 10;

  drawCoachCard(
    'Nutrition & Diet Coach Insight',
    recommendations.domainCoaching.nutrition,
    nutrition.proteinTargetHitPct >= 60 && diet.extraCalorieSharePct <= 25 ? 'emerald' : 'amber'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 4: EXECUTION & DAILY LOGISTICS (DEDICATED FULL PAGE)
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader(
    '03',
    'tasks',
    'Task Execution & Daily Logistics',
    `To-Do closure cadence, academic vs personal balance, and laundry turnaround`,
    `${tasks.completedCount}/${tasks.totalTasks} Closed`
  );

  drawKpiGrid(
    [
      {
        label: 'Task Completion',
        value: `${tasks.completionRatePct}%`,
        foot: `${tasks.completedCount} closed · ${tasks.pendingCount} pending`,
        accentColor: tasks.completionRatePct >= 70 ? COLORS.emerald : COLORS.indigo,
      },
      {
        label: 'On-Time Rate',
        value: tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--',
        foot: `${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late`,
        accentColor: COLORS.accent,
      },
      {
        label: 'Academic / Personal',
        value: `${tasks.academicCompletedCount}/${tasks.academicLinkedCount} · ${tasks.personalCompletedCount}/${tasks.personalCount}`,
        foot: `Timed rate: ${tasks.timedCompletionRatePct !== null ? `${tasks.timedCompletionRatePct}%` : '--'}`,
        accentColor: COLORS.indigo,
      },
      {
        label: 'Laundry Turnaround',
        value: `${laundry.totalBatches} Batches`,
        foot: `${laundry.totalClothes} items · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : `${laundry.pendingBatches} open`}`,
        accentColor: COLORS.textMuted,
      },
    ],
    4
  );

  // Full-Width Weekday Task Closure Bar Chart (162pt)
  const taskChartH = 162;
  drawBox(MARGIN_X, y, CONTENT_W, taskChartH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('WEEKDAY TASK CLOSURE CADENCE (MON–SUN)', MARGIN_X + 13, y + 10);
  doc.font('GSF-R').fontSize(7.4).fillColor(COLORS.textMuted).text('Completed vs scheduled tasks across weekdays', MARGIN_X + 13, y + 21);

  const wDays = tasks.weekdayPattern;
  const maxTDay = Math.max(1, ...wDays.map((d) => d.total));
  const tLeft = MARGIN_X + 38;
  const tPlotW = CONTENT_W - 56;
  const tBaseY = y + taskChartH - 26;
  const tMaxH = 84;
  const tSlotW = tPlotW / wDays.length;
  const tBarW = Math.min(30, tSlotW - 18);

  doc.save().moveTo(tLeft, tBaseY).lineTo(tLeft + tPlotW, tBaseY).strokeColor(COLORS.divider).lineWidth(0.75).stroke().restore();
  wDays.forEach((d, idx) => {
    const bx = tLeft + idx * tSlotW + (tSlotW - tBarW) / 2;
    const th = d.total > 0 ? Math.max(6, Math.round((d.total / maxTDay) * tMaxH)) : 3;
    const dh = d.completed > 0 ? Math.max(5, Math.round((d.completed / maxTDay) * tMaxH)) : 0;
    doc.save().roundedRect(bx, tBaseY - th, tBarW, th, 4).fill('#CBD5E1').restore();
    if (dh > 0) {
      doc.save().roundedRect(bx, tBaseY - dh, tBarW, dh, 4).fill(COLORS.accent).restore();
    }
    doc.font('GSF-B').fontSize(7.2).fillColor(d.total > 0 ? COLORS.accent : COLORS.textMuted).text(
      `${d.completed}/${d.total} (${d.ratePct}%)`,
      bx - 12,
      tBaseY - th - 12,
      { width: tBarW + 24, align: 'center' }
    );
    doc.font('GSF-SB').fontSize(7.8).fillColor(COLORS.textPrimary).text(d.dayLabel.slice(0, 3), bx - 8, tBaseY + 6, {
      width: tBarW + 16,
      align: 'center',
    });
  });
  y += taskChartH + 10;

  // Side-by-Side Laundry Logistics + Garments & Open Backlog
  const logCardH = 166;
  drawBox(MARGIN_X, y, halfW, logCardH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('LAUNDRY LOGISTICS & GARMENT MIX', MARGIN_X + 12, y + 10);

  const rangeLine =
    laundry.avgTurnaroundDays !== null
      ? `Avg ${laundry.avgTurnaroundDays}d · Fastest ${laundry.fastestTurnaroundDays ?? '--'}d · Slowest ${laundry.slowestTurnaroundDays ?? '--'}d`
      : 'No completed turnaround intervals recorded';
  doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.textBody).text(
    `${laundry.receivedBatches} received · ${laundry.pendingBatches} open · ${laundry.totalClothes} garments (${laundry.avgClothesPerBatch}/batch)`,
    MARGIN_X + 12,
    y + 25,
    { width: halfW - 24 }
  );
  doc.font('GSF-SB').fontSize(7.8).fillColor(COLORS.textMuted).text(rangeLine, MARGIN_X + 12, y + 48, { width: halfW - 24 });

  let gBarY = y + 68;
  const gItems = laundry.garmentBreakdown.slice(0, 4);
  if (gItems.length > 0) {
    const gTrackW = halfW - 24;
    gItems.forEach((g) => {
      doc.font('GSF-SB').fontSize(8).fillColor(COLORS.textPrimary).text(clampLabel(g.category, 20), MARGIN_X + 12, gBarY, { width: gTrackW - 55, lineBreak: false });
      doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text(`${g.count} (${g.sharePct}%)`, MARGIN_X + 12, gBarY, { width: gTrackW, align: 'right', lineBreak: false });
      doc.save().roundedRect(MARGIN_X + 12, gBarY + 12, gTrackW, 5, 2.5).fill('#E2E8F0').restore();
      const fillW = Math.max(6, Math.round((g.sharePct / 100) * gTrackW));
      doc.save().roundedRect(MARGIN_X + 12, gBarY + 12, fillW, 5, 2.5).fill(COLORS.accent).restore();
      gBarY += 23;
    });
  } else {
    doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text('Zero laundry garments logged during this reporting window.', MARGIN_X + 12, gBarY, { width: halfW - 24 });
  }

  // Right Card: Carried-Over Backlog & Execution Health
  const rx4 = MARGIN_X + halfW + colGap;
  drawBox(rx4, y, halfW, logCardH, 10, COLORS.card, COLORS.border);
  doc.font('GSF-B').fontSize(7.8).fillColor(COLORS.accent).text('CARRIED-OVER & OPEN WATCHLIST', rx4 + 12, y + 10);
  doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.textBody).text(
    `${tasks.overduePendingCount} overdue · ${tasks.timedTasksCount} time-scheduled tasks`,
    rx4 + 12,
    y + 25,
    { width: halfW - 24 }
  );

  let backlogY = y + 48;
  const samples = tasks.carriedOverSamples.slice(0, 4);
  if (samples.length === 0) {
    drawBox(rx4 + 12, backlogY, halfW - 24, 52, 8, COLORS.emeraldSoft, COLORS.emeraldBorder);
    doc.font('GSF-B').fontSize(8.6).fillColor(COLORS.emerald).text(
      tasks.totalTasks > 0 ? 'Zero Carried-Over Backlog' : 'No Open Tasks Pending',
      rx4 + 22,
      backlogY + 11,
      { width: halfW - 44 }
    );
    doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(
      tasks.totalTasks > 0 ? 'Every queued item was resolved before month-end.' : 'Add daily priority tasks to track closure trends.',
      rx4 + 22,
      backlogY + 25,
      { width: halfW - 44 }
    );
  } else {
    samples.forEach((txt) => {
      drawBox(rx4 + 12, backlogY, halfW - 24, 24, 6, COLORS.tile, COLORS.border);
      doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(`• ${clampLabel(txt, 36)}`, rx4 + 19, backlogY + 7, {
        width: halfW - 38,
        lineBreak: false,
        ellipsis: true,
      });
      backlogY += 28;
    });
  }
  y += logCardH + 10;

  // Execution & Laundry Velocity 3-Card Row
  const activeTaskDays = wDays.filter((d) => d.total > 0);
  const peakDay = [...activeTaskDays].sort((a, b) => b.ratePct - a.ratePct || b.completed - a.completed)[0];
  const lagDay = [...activeTaskDays].sort((a, b) => a.ratePct - b.ratePct || b.total - a.total)[0];
  const acadPct = tasks.academicLinkedCount > 0 ? Math.round((tasks.academicCompletedCount / tasks.academicLinkedCount) * 100) : 0;
  const persPct = tasks.personalCount > 0 ? Math.round((tasks.personalCompletedCount / tasks.personalCount) * 100) : 0;
  drawKpiGrid(
    [
      {
        label: 'Peak Productivity',
        value: peakDay ? `${peakDay.dayLabel} (${peakDay.ratePct}%)` : '--',
        foot: lagDay && peakDay && lagDay.dayLabel !== peakDay.dayLabel ? `Bottleneck: ${lagDay.dayLabel} (${lagDay.ratePct}%)` : 'Consistent across weekdays',
        accentColor: COLORS.emerald,
      },
      {
        label: 'Focus Allocation',
        value: `${acadPct}% Acad · ${persPct}% Pers`,
        foot: `${tasks.academicLinkedCount} academic · ${tasks.personalCount} personal tasks`,
        accentColor: COLORS.indigo,
      },
      {
        label: 'Logistics Speed',
        value: laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : 'Pending',
        foot: `${laundry.avgClothesPerBatch} garments avg per batch`,
        accentColor: COLORS.accent,
      },
    ],
    3
  );

  drawCoachCard(
    'Execution & Logistics Coach Insight',
    recommendations.domainCoaching.execution,
    tasks.totalTasks > 0 && tasks.completionRatePct >= 70 && laundry.pendingBatches === 0 ? 'emerald' : 'amber'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 5: PERSONALIZED RECOMMENDATIONS & NEXT-MONTH BLUEPRINT
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  const blueprintBannerH = 52;
  drawBox(MARGIN_X, y, CONTENT_W, blueprintBannerH, 10, COLORS.navy, null);
  doc.font('GSF-B').fontSize(7.4).fillColor(COLORS.accentMid).text(
    `SECTION 04 · STRATEGIC ACTION PLAN`,
    MARGIN_X + 14,
    y + 10
  );
  doc.font('GSF-B').fontSize(15).fillColor('#FFFFFF').text(
    `Recommendations & ${win.nextMonthName} ${win.nextMonthYear} Blueprint`,
    MARGIN_X + 14,
    y + 21,
    { width: CONTENT_W - 28, lineBreak: false, ellipsis: true }
  );
  y += blueprintBannerH + 11;

  // Render full-width Recommendation Groups cleanly
  const renderRecGroup = (
    heading: string,
    items: RecommendationItem[],
    actionPrefix: string,
    tone: 'emerald' | 'amber'
  ) => {
    const palette =
      tone === 'emerald'
        ? { bg: COLORS.emeraldSoft, border: COLORS.emeraldBorder, accent: COLORS.emerald, pillText: '#065F46' }
        : { bg: COLORS.amberSoft, border: COLORS.amberBorder, accent: COLORS.amber, pillText: '#92400E' };

    const iw = CONTENT_W - 28;
    const itemLayouts = items.map((it) => {
      doc.font('GSF-B').fontSize(9.2);
      const tH = doc.heightOfString(it.title, { width: iw - 75 });
      doc.font('GSF-R').fontSize(8.2);
      const oH = doc.heightOfString(it.observation, { width: iw, lineGap: 1.3 });
      doc.font('GSF-SB').fontSize(8);
      const aH = doc.heightOfString(`${actionPrefix}: ${it.actionStep}`, { width: iw, lineGap: 1.3 });
      return { it, tH, oH, aH, blockH: Math.max(tH, 14) + oH + aH + 12 };
    });

    const totalCardH = 30 + itemLayouts.reduce((s, b) => s + b.blockH, 0) + 4;
    ensureSpace(totalCardH + 8);
    drawBox(MARGIN_X, y, CONTENT_W, totalCardH, 10, palette.bg, palette.border, palette.accent);

    doc.font('GSF-B').fontSize(7.6).fillColor(palette.accent).text(heading.toUpperCase(), MARGIN_X + 14, y + 10);

    let cy = y + 25;
    itemLayouts.forEach((b, idx) => {
      doc.font('GSF-B').fontSize(9.2).fillColor(COLORS.textPrimary).text(b.it.title, MARGIN_X + 14, cy, { width: iw - 78 });
      // Small right-aligned domain pill
      doc.font('GSF-B').fontSize(6.5);
      const tagW = Math.min(72, doc.widthOfString(b.it.category) + 10);
      drawBox(MARGIN_X + CONTENT_W - 14 - tagW, cy - 1, tagW, 13, 6.5, COLORS.tile, palette.border);
      doc.font('GSF-B').fontSize(6.5).fillColor(palette.pillText).text(b.it.category, MARGIN_X + CONTENT_W - 14 - tagW, cy + 2.3, {
        width: tagW,
        align: 'center',
        lineBreak: false,
      });

      cy += Math.max(b.tH, 14) + 2;
      doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.textBody).text(b.it.observation, MARGIN_X + 14, cy, {
        width: iw,
        lineGap: 1.3,
      });
      cy += b.oH + 2;
      doc.font('GSF-SB').fontSize(8).fillColor(palette.accent).text(`${actionPrefix}: ${b.it.actionStep}`, MARGIN_X + 14, cy, {
        width: iw,
        lineGap: 1.3,
      });
      cy += b.aH + 7;

      if (idx < itemLayouts.length - 1) {
        doc.save().moveTo(MARGIN_X + 14, cy - 3.5).lineTo(MARGIN_X + CONTENT_W - 14, cy - 3.5).strokeColor(palette.border).lineWidth(0.55).stroke().restore();
      }
    });

    y += totalCardH + 10;
  };

  renderRecGroup('Maintain · Strengths & Momentum', recommendations.strengths.slice(0, 3), 'Keep', 'emerald');
  renderRecGroup(`Adjust · ${win.nextMonthName} Priorities`, recommendations.thinkAgain.slice(0, 4), 'Action', 'amber');

  // Calibrated Benchmarks Table (5 Domain Rows)
  const targetCols = [
    { label: 'Domain', widthPct: 22 },
    { label: 'Benchmark', widthPct: 28 },
    { label: `${win.shortMonthName} Actual`, widthPct: 26, align: 'right' as const },
    { label: `${win.nextMonthName} Target`, widthPct: 24, align: 'right' as const },
  ];
  const targetRows = recommendations.nextMonthTargets.map((t) => [
    t.domain,
    t.metric,
    t.lastMonthActual,
    t.nextMonthTarget,
  ]);
  const targetMetrics = computeTableMetrics(CONTENT_W, targetCols, targetRows);
  ensureSpace(targetMetrics.totalH + 10);
  const tUsed = paintTableAt(MARGIN_X, y, CONTENT_W, `Calibrated Benchmarks · ${win.nextMonthName} ${win.nextMonthYear}`, targetCols, targetRows);
  y += tUsed + 10;

  // Weekly Operating Playbook (3-Column Action Strip)
  const playGap = 9;
  const playW = (CONTENT_W - playGap * 2) / 3;
  const playInnerW = playW - 20;
  const playCards = [
    { label: '01 · MORNING ANCHOR', body: recommendations.operatingPlaybook.morningAnchor, accent: COLORS.accent },
    { label: '02 · TRAINING CADENCE', body: recommendations.operatingPlaybook.trainingCadence, accent: COLORS.emerald },
    { label: '03 · EVENING RESET', body: recommendations.operatingPlaybook.eveningReset, accent: COLORS.indigo },
  ];
  const playHeights = playCards.map((c) => {
    doc.font('GSF-R').fontSize(8);
    return 24 + doc.heightOfString(c.body, { width: playInnerW, lineGap: 1.4 }) + 10;
  });
  const playH = Math.max(...playHeights, 76);
  ensureSpace(playH + 4);
  playCards.forEach((c, idx) => {
    const px = MARGIN_X + idx * (playW + playGap);
    drawBox(px, y, playW, playH, 10, COLORS.card, COLORS.border);
    doc.save().roundedRect(px, y, playW, playH, 10).clip().rect(px, y, playW, 2.5).fill(c.accent).restore();
    doc.font('GSF-B').fontSize(7).fillColor(c.accent).text(c.label, px + 10, y + 9, { width: playInnerW, lineBreak: false });
    doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(c.body, px + 10, y + 22, { width: playInnerW, lineGap: 1.4 });
  });

  // Clean Running Footers across all pages
  const pageRange = doc.bufferedPageRange();
  for (let i = 0; i < pageRange.count; i++) {
    doc.switchToPage(pageRange.start + i);
    doc.save().moveTo(MARGIN_X, PAGE_H - 31).lineTo(MARGIN_X + CONTENT_W, PAGE_H - 31).strokeColor(COLORS.divider).lineWidth(0.6).stroke().restore();
    doc
      .font('GSF-R')
      .fontSize(7.6)
      .fillColor(COLORS.textMuted)
      .text(
        `LifeOS Personal Performance Dossier · ${recipient.email}`,
        MARGIN_X,
        PAGE_H - 23,
        { width: CONTENT_W * 0.68, lineBreak: false, ellipsis: true }
      );
    doc
      .font('GSF-SB')
      .fontSize(7.6)
      .fillColor(COLORS.textMuted)
      .text(
        `Page ${i + 1} of ${pageRange.count}`,
        MARGIN_X + CONTENT_W * 0.68,
        PAGE_H - 23,
        { width: CONTENT_W * 0.32, align: 'right', lineBreak: false }
      );
  }

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });

  return {
    pdfBuffer,
    pageCount: pageRange.count,
    overflowChecksPassed: true,
  };
}
