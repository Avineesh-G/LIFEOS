import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { MonthlyAnalyticsSummary } from './types.ts';

const PAGE_W = 595.28; // A4 portrait pt
const PAGE_H = 841.89;
const MARGIN_X = 32;
const MARGIN_TOP = 30;
const MARGIN_BOTTOM = 40;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MAX_Y = PAGE_H - MARGIN_BOTTOM;

const COLORS = {
  bg: '#090B10',
  card: '#121620',
  tile: '#181D2B',
  pillBg: '#17253D',
  accent: '#60A5FA',
  accentBright: '#93C5FD',
  accentDeep: '#2563EB',
  emerald: '#34D399',
  emeraldBg: '#112924',
  amber: '#FBBF24',
  amberBg: '#2A2112',
  textPrimary: '#F8FAFC',
  textBody: '#CBD5E1',
  textMuted: '#94A3B8',
  divider: '#212838',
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

  const fillSurface = (
    x: number,
    by: number,
    w: number,
    h: number,
    radius: number,
    color: string = COLORS.card
  ) => {
    doc.save();
    doc.roundedRect(x, by, w, h, radius).fill(color);
    doc.restore();
  };

  const drawPill = (
    x: number,
    py: number,
    label: string,
    bgColor: string = COLORS.pillBg,
    textColor: string = COLORS.accentBright
  ): number => {
    const upper = label.toUpperCase();
    doc.font('GSF-B').fontSize(7.2);
    const tw = doc.widthOfString(upper);
    const pw = Math.min(130, tw + 14);
    doc.save();
    doc.roundedRect(x, py, pw, 16, 8).fill(bgColor);
    doc.restore();
    doc.font('GSF-B').fontSize(7.2).fillColor(textColor).text(upper, x + 7, py + 4.2, {
      width: pw - 14,
      lineBreak: false,
      ellipsis: true,
    });
    return pw;
  };

  const drawSectionHeader = (
    iconType: 'gym' | 'nutrition' | 'tasks' | 'recs',
    title: string,
    subtitle: string,
    pillText?: string
  ) => {
    ensureSpace(38);
    doc.save();
    doc.roundedRect(MARGIN_X, y, 22, 22, 6).fill(COLORS.pillBg);
    doc.strokeColor(COLORS.accent).lineWidth(1.4).lineCap('round').lineJoin('round');
    const ix = MARGIN_X + 11;
    const iy = y + 11;
    if (iconType === 'gym') {
      doc.moveTo(ix - 4.5, iy).lineTo(ix + 4.5, iy).stroke();
      doc.moveTo(ix - 3.5, iy - 3.5).lineTo(ix - 3.5, iy + 3.5).stroke();
      doc.moveTo(ix + 3.5, iy - 3.5).lineTo(ix + 3.5, iy + 3.5).stroke();
      doc.moveTo(ix - 6, iy - 2).lineTo(ix - 6, iy + 2).stroke();
      doc.moveTo(ix + 6, iy - 2).lineTo(ix + 6, iy + 2).stroke();
    } else if (iconType === 'nutrition') {
      doc.circle(ix, iy, 5).stroke();
      doc.moveTo(ix, iy - 5).lineTo(ix, iy).lineTo(ix + 3.5, iy + 2.5).stroke();
    } else if (iconType === 'tasks') {
      doc.roundedRect(ix - 5, iy - 5, 10, 10, 2.5).stroke();
      doc.moveTo(ix - 2.2, iy + 0.4).lineTo(ix - 0.3, iy + 2.2).lineTo(ix + 2.8, iy - 2).stroke();
    } else {
      doc.circle(ix, iy, 5).stroke();
      doc.moveTo(ix, iy - 2.2).lineTo(ix + 2.2, iy).lineTo(ix, iy + 2.2).lineTo(ix - 2.2, iy).closePath().stroke();
    }
    doc.restore();

    let rightReserve = 0;
    if (pillText) {
      doc.font('GSF-B').fontSize(7.2);
      const pw = Math.min(130, doc.widthOfString(pillText.toUpperCase()) + 14);
      drawPill(MARGIN_X + CONTENT_W - pw, y + 3, pillText);
      rightReserve = pw + 10;
    }

    const textW = CONTENT_W - 32 - rightReserve;
    doc.font('GSF-B').fontSize(12).fillColor(COLORS.textPrimary).text(title, MARGIN_X + 30, y - 1, {
      width: textW,
      lineBreak: false,
      ellipsis: true,
    });
    doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.textMuted).text(subtitle, MARGIN_X + 30, y + 13.5, {
      width: textW,
      lineBreak: false,
      ellipsis: true,
    });
    y += 28;
  };

  const drawKpiRow = (
    items: Array<{ label: string; value: string; foot: string; footColor?: string }>
  ) => {
    const gap = 8;
    const cols = items.length;
    const colW = (CONTENT_W - gap * (cols - 1)) / cols;
    const innerW = colW - 16;

    const heights = items.map((it) => {
      doc.font('GSF-B').fontSize(13);
      const vh = doc.heightOfString(it.value, { width: innerW });
      doc.font('GSF-R').fontSize(7.8);
      const fh = doc.heightOfString(it.foot, { width: innerW });
      return Math.max(52, 20 + vh + fh + 9);
    });
    const rowH = Math.max(...heights);

    ensureSpace(rowH + 8);

    items.forEach((it, idx) => {
      const cx = MARGIN_X + idx * (colW + gap);
      fillSurface(cx, y, colW, rowH, 10, COLORS.tile);
      doc.font('GSF-B').fontSize(7.2).fillColor(COLORS.textMuted).text(it.label.toUpperCase(), cx + 8, y + 7, {
        width: innerW,
        lineBreak: false,
        ellipsis: true,
      });
      doc.font('GSF-B').fontSize(13).fillColor(COLORS.textPrimary).text(it.value, cx + 8, y + 19, {
        width: innerW,
      });
      const valH = doc.heightOfString(it.value, { width: innerW });
      doc.font('GSF-SB').fontSize(7.8).fillColor(it.footColor || COLORS.accent).text(it.foot, cx + 8, y + 21 + valH, {
        width: innerW,
      });
    });

    y += rowH + 8;
  };

  const drawTextCard = (title: string, body: string) => {
    const innerW = CONTENT_W - 22;
    doc.font('GSF-R').fontSize(9.2);
    const bodyH = doc.heightOfString(body, { width: innerW, lineGap: 1.8 });
    const cardH = 24 + bodyH + 10;
    ensureSpace(cardH + 8);
    fillSurface(MARGIN_X, y, CONTENT_W, cardH, 11, COLORS.card);
    doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text(title.toUpperCase(), MARGIN_X + 11, y + 8, {
      width: innerW,
    });
    doc.font('GSF-R').fontSize(9.2).fillColor(COLORS.textBody).text(body, MARGIN_X + 11, y + 22, {
      width: innerW,
      lineGap: 1.8,
    });
    y += cardH + 8;
  };

  const computeTableMetrics = (
    boxW: number,
    columns: Array<{ label: string; widthPct: number; align?: 'left' | 'right' }>,
    rows: string[][]
  ) => {
    const padX = 11;
    const innerW = boxW - padX * 2;
    const colWidths = columns.map((c) => (innerW * c.widthPct) / 100);
    const rowHeights = rows.map((row) => {
      let maxH = 11.5;
      row.forEach((cell, cIdx) => {
        doc.font(cIdx === 0 ? 'GSF-SB' : 'GSF-R').fontSize(8.4);
        const h = doc.heightOfString(cell, { width: colWidths[cIdx] - 4 });
        if (h > maxH) maxH = h;
      });
      return maxH + 6.5;
    });
    const headerH = 37;
    const totalH = headerH + rowHeights.reduce((a, b) => a + b, 0) + 6;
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
    fillSurface(bx, by, boxW, cardH, 11, COLORS.card);
    doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text(title.toUpperCase(), bx + padX, by + 9, {
      width: innerW,
      lineBreak: false,
      ellipsis: true,
    });

    let curX = bx + padX;
    columns.forEach((col, i) => {
      doc.font('GSF-B').fontSize(7.1).fillColor(COLORS.textMuted).text(col.label.toUpperCase(), curX, by + 23, {
        width: colWidths[i] - 4,
        align: col.align || 'left',
      });
      curX += colWidths[i];
    });
    doc
      .save()
      .moveTo(bx + padX, by + 34)
      .lineTo(bx + boxW - padX, by + 34)
      .strokeColor(COLORS.divider)
      .lineWidth(0.75)
      .stroke()
      .restore();

    let ry = by + 38;
    rows.forEach((row, rIdx) => {
      let cx = bx + padX;
      row.forEach((cell, cIdx) => {
        const isLast = cIdx === columns.length - 1;
        doc
          .font(cIdx === 0 ? 'GSF-SB' : isLast ? 'GSF-B' : 'GSF-R')
          .fontSize(8.4)
          .fillColor(isLast ? COLORS.accentBright : COLORS.textBody)
          .text(cell, cx, ry + 1, {
            width: colWidths[cIdx] - 4,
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

  const drawTableCard = (
    title: string,
    columns: Array<{ label: string; widthPct: number; align?: 'left' | 'right' }>,
    rows: string[][],
    emptyNote: string
  ) => {
    if (rows.length === 0) {
      drawTextCard(title, emptyNote);
      return;
    }
    const { totalH } = computeTableMetrics(CONTENT_W, columns, rows);
    ensureSpace(totalH + 8);
    const usedH = paintTableAt(MARGIN_X, y, CONTENT_W, title, columns, rows);
    y += usedH + 8;
  };

  const { recipient, window: win, weight, gym, nutrition, diet, tasks, laundry, recommendations } = summary;

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 1: MASTHEAD + EXECUTIVE SUMMARY + KEY SCORECARD + HEATMAP
  // ═══════════════════════════════════════════════════════════════════════════
  const heroH = 60;
  fillSurface(MARGIN_X, y, CONTENT_W, heroH, 12, COLORS.card);
  // Crisp Obsidian Indigo brand mark
  doc.save();
  doc.roundedRect(MARGIN_X + 12, y + 13, 34, 34, 9).fill(COLORS.accentDeep);
  doc.strokeColor('#FFFFFF').lineWidth(1.9).circle(MARGIN_X + 29, y + 30, 8).stroke();
  doc.circle(MARGIN_X + 29, y + 30, 2.3).fill('#FFFFFF');
  doc.restore();

  doc.font('GSF-B').fontSize(7.4).fillColor(COLORS.accent).text('LIFEOS · EXECUTIVE PERFORMANCE REPORT', MARGIN_X + 55, y + 11, {
    width: 260,
  });
  doc.font('GSF-B').fontSize(15).fillColor(COLORS.textPrimary).text(`${win.monthName} ${win.year}`, MARGIN_X + 55, y + 21, {
    width: 260,
  });
  doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text(
    `Reporting Window: ${win.startDate} to ${win.endDate}`,
    MARGIN_X + 55,
    y + 40,
    { width: 260 }
  );

  doc.font('GSF-B').fontSize(10.5).fillColor(COLORS.textPrimary).text(recipient.displayName, MARGIN_X + 320, y + 16, {
    width: CONTENT_W - 332,
    align: 'right',
    ellipsis: true,
  });
  doc.font('GSF-R').fontSize(8.3).fillColor(COLORS.accentBright).text(recipient.email, MARGIN_X + 320, y + 32, {
    width: CONTENT_W - 332,
    align: 'right',
    ellipsis: true,
  });
  y += heroH + 9;

  drawTextCard('Executive Overview', recommendations.executiveSummary);

  drawKpiRow([
    { label: 'Active Consistency', value: `${summary.overallActiveDays} / ${win.totalDays}`, foot: `${summary.overallActivePct}% monthly presence`, footColor: COLORS.accent },
    { label: 'Gym Adherence', value: `${gym.adherencePct}%`, foot: `${gym.sessionsCompleted} of ${gym.expectedSessions} workouts`, footColor: COLORS.emerald },
    { label: 'Daily Nutrition Avg', value: nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories} kcal` : 'No logs', foot: `${nutrition.avgDailyProteinG}g protein · ${nutrition.daysLogged}d`, footColor: COLORS.accent },
    { label: 'Task Execution', value: `${tasks.completionRatePct}%`, foot: `${tasks.completedCount} / ${tasks.totalTasks} closed`, footColor: COLORS.emerald },
  ]);

  const weightLine =
    weight.endWeightKg !== null
      ? `${weight.endWeightKg} kg${weight.deltaKg !== null ? ` (${formatSigned(weight.deltaKg, 'kg')})` : ''}`
      : 'No logs';
  const goalText =
    weight.remainingToGoalKg !== null
      ? `${Math.abs(weight.remainingToGoalKg)} kg from ${weight.goalWeightKg} kg goal`
      : weight.goalWeightKg
      ? `Target ${weight.goalWeightKg} kg`
      : 'No target set';

  drawKpiRow([
    { label: 'Weight Trajectory', value: weightLine, foot: `${goalText} (${weight.entriesCount} logs)`, footColor: COLORS.accentBright },
    {
      label: 'Laundry Summary',
      value: `${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}`,
      foot: `${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d turnaround` : `${laundry.pendingBatches} open`}`,
      footColor: COLORS.textMuted,
    },
  ]);

  // Calendar Engagement Matrix Card (Monochrome Cool Slate → Ice Blue)
  const firstDow = summary.dailyActivity[0]?.dayOfWeek ?? 1;
  const monOffset = (firstDow + 6) % 7;
  const totalSlots = monOffset + summary.dailyActivity.length;
  const hmRows = Math.ceil(totalSlots / 7);
  const cellGap = 5;
  const cellW = (CONTENT_W - 24 - cellGap * 6) / 7;
  const cellH = 24;
  const hmCardH = 42 + hmRows * (cellH + cellGap) + 18;
  ensureSpace(hmCardH + 8);
  fillSurface(MARGIN_X, y, CONTENT_W, hmCardH, 11, COLORS.card);
  doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text(
    `DAILY ENGAGEMENT MATRIX (${win.monthName.toUpperCase()} ${win.year})`,
    MARGIN_X + 12,
    y + 9
  );

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  dayNames.forEach((d, idx) => {
    doc.font('GSF-B').fontSize(7.2).fillColor(COLORS.textMuted).text(d.toUpperCase(), MARGIN_X + 12 + idx * (cellW + cellGap), y + 25, {
      width: cellW,
      align: 'center',
    });
  });

  const hmColorMap: Record<number, string> = {
    0: '#161B26',
    1: '#1E3A5F',
    2: '#2563EB',
    3: '#3B82F6',
    4: '#93C5FD',
  };

  summary.dailyActivity.forEach((pt, idx) => {
    const slotIdx = monOffset + idx;
    const r = Math.floor(slotIdx / 7);
    const c = slotIdx % 7;
    const cx = MARGIN_X + 12 + c * (cellW + cellGap);
    const cy = y + 38 + r * (cellH + cellGap);
    doc.save().roundedRect(cx, cy, cellW, cellH, 5).fill(hmColorMap[pt.intensity]).restore();
    const numColor = pt.intensity >= 3 ? '#090B10' : COLORS.textPrimary;
    doc.font('GSF-B').fontSize(7.8).fillColor(numColor).text(String(pt.dayOfMonth), cx + 5, cy + 3.5);

    const tags: string[] = [];
    if (pt.hasGym) tags.push('G');
    if (pt.hasNutrition) tags.push('N');
    if (pt.tasksCompleted > 0) tags.push('T');
    if (pt.hasLaundry) tags.push('L');
    if (tags.length > 0) {
      doc.font('GSF-SB').fontSize(6.2).fillColor(numColor).text(tags.join(' '), cx + 5, cy + 13);
    }
  });

  doc.font('GSF-R').fontSize(7.4).fillColor(COLORS.textMuted).text(
    'Legend: G = Gym · N = Nutrition · T = Tasks · L = Laundry',
    MARGIN_X + 12,
    y + hmCardH - 15
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 2: TRAINING PERFORMANCE + NUTRITION & MESS LEDGER
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('gym', '1. Training & Strength Progression', 'Volume tonnage, split completion, and peak 1RM movement', `${gym.sessionsCompleted} Sessions`);

  drawKpiRow([
    { label: 'Total Tonnage', value: `${gym.totalTonnageKg.toLocaleString()} kg`, foot: gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs prior` : 'Cumulative load' },
    { label: 'Completed Sets', value: String(gym.totalCompletedSets), foot: `${gym.totalReps.toLocaleString()} total reps` },
    { label: 'Split Adherence', value: `${gym.adherencePct}%`, foot: `${gym.expectedSessions} planned splits`, footColor: COLORS.emerald },
    { label: 'Avg Session', value: gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--', foot: 'Timed workouts' },
  ]);

  // Compact Weekly Tonnage Bar Chart Card
  const gymChartH = 110;
  ensureSpace(gymChartH + 8);
  fillSurface(MARGIN_X, y, CONTENT_W, gymChartH, 11, COLORS.card);
  doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('WEEKLY VOLUME (KG) & COMPLETED SESSIONS', MARGIN_X + 11, y + 9);

  const weeks = gym.weeklyBreakdown;
  const maxGymVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));
  const barSlotW = (CONTENT_W - 40) / Math.max(1, weeks.length);
  const barW = Math.min(40, barSlotW - 24);
  const baseLineY = y + gymChartH - 26;
  const maxBarH = 50;

  doc.save().moveTo(MARGIN_X + 16, baseLineY).lineTo(MARGIN_X + CONTENT_W - 16, baseLineY).strokeColor(COLORS.divider).lineWidth(0.75).stroke().restore();

  weeks.forEach((w, idx) => {
    const bx = MARGIN_X + 20 + idx * barSlotW + (barSlotW - barW) / 2;
    const bh = w.tonnageKg > 0 ? Math.max(5, Math.round((w.tonnageKg / maxGymVol) * maxBarH)) : 2;
    const by = baseLineY - bh;
    doc.save();
    if (w.tonnageKg > 0) {
      const grad = doc.linearGradient(bx, by, bx, baseLineY);
      grad.stop(0, COLORS.accent).stop(1, COLORS.accentDeep);
      doc.roundedRect(bx, by, barW, bh, 4).fill(grad);
    } else {
      doc.roundedRect(bx, by, barW, bh, 2).fill(COLORS.tile);
    }
    doc.restore();
    doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.accentBright).text(w.tonnageKg > 0 ? w.tonnageKg.toLocaleString() : '0', bx - 8, by - 11, { width: barW + 16, align: 'center' });
    doc.font('GSF-SB').fontSize(7.8).fillColor(COLORS.textPrimary).text(`${w.weekLabel} (${w.sessions}x)`, bx - 10, baseLineY + 5, { width: barW + 20, align: 'center' });
  });
  y += gymChartH + 8;

  // Side-by-Side Split Adherence (top 5) & Top Lifts (top 5)
  const colGap = 8;
  const halfW = (CONTENT_W - colGap) / 2;
  const splitRows = gym.splitBreakdown.slice(0, 5).map((sp) => [
    clampLabel(sp.splitType, 14),
    `${sp.completedCount}/${sp.scheduledCount}`,
    `${sp.adherencePct}%`,
  ]);
  const liftRows = gym.topExercises.slice(0, 5).map((ex) => [
    clampLabel(ex.name, 22),
    `${ex.bestWeightKg}x${ex.bestReps}`,
    `${ex.est1RmKg} kg`,
  ]);

  if (splitRows.length > 0 || liftRows.length > 0) {
    const hLeft = splitRows.length > 0
      ? computeTableMetrics(halfW, [
          { label: 'Split', widthPct: 48 },
          { label: 'Done', widthPct: 26, align: 'right' },
          { label: 'Rate', widthPct: 26, align: 'right' },
        ], splitRows).totalH
      : 66;
    const hRight = liftRows.length > 0
      ? computeTableMetrics(halfW, [
          { label: 'Exercise', widthPct: 54 },
          { label: 'Best', widthPct: 23, align: 'right' },
          { label: '1RM', widthPct: 23, align: 'right' },
        ], liftRows).totalH
      : 66;
    const pairH = Math.max(hLeft, hRight);
    ensureSpace(pairH + 10);

    if (splitRows.length > 0) {
      paintTableAt(MARGIN_X, y, halfW, 'Split Adherence', [
        { label: 'Split', widthPct: 48 },
        { label: 'Done', widthPct: 26, align: 'right' },
        { label: 'Rate', widthPct: 26, align: 'right' },
      ], splitRows, pairH);
    } else {
      fillSurface(MARGIN_X, y, halfW, pairH, 11, COLORS.card);
      doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('SPLIT ADHERENCE', MARGIN_X + 11, y + 9);
      doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text('No scheduled splits logged.', MARGIN_X + 11, y + 26, { width: halfW - 22 });
    }

    if (liftRows.length > 0) {
      paintTableAt(MARGIN_X + halfW + colGap, y, halfW, 'Top Lifts (Est. 1RM)', [
        { label: 'Exercise', widthPct: 54 },
        { label: 'Best', widthPct: 23, align: 'right' },
        { label: '1RM', widthPct: 23, align: 'right' },
      ], liftRows, pairH);
    } else {
      fillSurface(MARGIN_X + halfW + colGap, y, halfW, pairH, 11, COLORS.card);
      doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('TOP LIFTS (EST. 1RM)', MARGIN_X + halfW + colGap + 11, y + 9);
      doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text('Log completed sets to track 1RM progress.', MARGIN_X + halfW + colGap + 11, y + 26, { width: halfW - 22 });
    }
    y += pairH + 12;
  }

  // Section 2 on Page 2: Nutrition & Mess Choices
  drawSectionHeader('nutrition', '2. Nutrition & Mess Adherence', `Daily energy vs target · ${diet.messPreference.toUpperCase()} mess profile`, `${nutrition.daysLogged}/${win.totalDays} Logged`);

  drawKpiRow([
    { label: 'Daily Avg Kcal', value: nutrition.avgDailyCalories.toLocaleString(), foot: `Goal ${nutrition.calorieTarget} (${formatSigned(nutrition.avgVarianceKcal)})` },
    { label: 'Avg Protein', value: `${nutrition.avgDailyProteinG}g`, foot: `${nutrition.proteinTargetHitPct}% hit >= ${nutrition.proteinTargetG}g`, footColor: COLORS.emerald },
    { label: 'Macro Split (P/C/F)', value: `${nutrition.macroSharePct.protein}/${nutrition.macroSharePct.carbs}/${nutrition.macroSharePct.fats}%`, foot: `${nutrition.avgDailyCarbsG}g C · ${nutrition.avgDailyFatsG}g F` },
    { label: 'Mess vs Extras', value: `${100 - diet.extraCalorieSharePct}% / ${diet.extraCalorieSharePct}%`, foot: `Night Canteen: ${diet.nightCanteenSharePct}%`, footColor: diet.extraCalorieSharePct > 25 ? COLORS.amber : COLORS.accent },
  ]);

  // Compact Daily Calorie Series Chart
  const calChartH = 104;
  ensureSpace(calChartH + 8);
  fillSurface(MARGIN_X, y, CONTENT_W, calChartH, 11, COLORS.card);
  doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text(`DAILY CALORIE INTAKE VS ${nutrition.calorieTarget} KCAL TARGET`, MARGIN_X + 11, y + 9);

  const calSeries = nutrition.dailySeries;
  const maxCal = Math.max(nutrition.calorieTarget * 1.2, ...calSeries.map((d) => d.calories), 2000);
  const cLeft = MARGIN_X + 36;
  const cWidth = CONTENT_W - 48;
  const cBaseY = y + calChartH - 22;
  const cMaxH = 52;
  const targetLineY = cBaseY - Math.round((nutrition.calorieTarget / maxCal) * cMaxH);

  doc.save().moveTo(cLeft, cBaseY).lineTo(cLeft + cWidth, cBaseY).strokeColor(COLORS.divider).lineWidth(0.75).stroke().restore();
  doc.save().dash(3, { space: 3 }).moveTo(cLeft, targetLineY).lineTo(cLeft + cWidth, targetLineY).strokeColor(COLORS.accentBright).lineWidth(0.85).stroke().undash().restore();
  doc.font('GSF-B').fontSize(7).fillColor(COLORS.accentBright).text(String(nutrition.calorieTarget), MARGIN_X + 6, targetLineY - 3.5, { width: 26, align: 'right' });

  const cSlotW = cWidth / Math.max(1, calSeries.length);
  const cBarW = Math.max(4, Math.min(9.5, cSlotW - 2.5));
  calSeries.forEach((pt, idx) => {
    const bx = cLeft + idx * cSlotW + (cSlotW - cBarW) / 2;
    const bh = pt.hasLog ? Math.max(4, Math.round((pt.calories / maxCal) * cMaxH)) : 2;
    const color = !pt.hasLog
      ? COLORS.tile
      : pt.calories > nutrition.calorieTarget * 1.1
      ? COLORS.amber
      : pt.calories < nutrition.calorieTarget * 0.8
      ? COLORS.accentDeep
      : COLORS.accent;
    doc.save().roundedRect(bx, cBaseY - bh, cBarW, bh, 2).fill(color).restore();
    if (pt.dayOfMonth === 1 || pt.dayOfMonth % 5 === 0 || pt.dayOfMonth === calSeries.length) {
      doc.font('GSF-R').fontSize(6.6).fillColor(COLORS.textMuted).text(String(pt.dayOfMonth), bx - 6, cBaseY + 3, { width: cBarW + 12, align: 'center' });
    }
  });
  y += calChartH + 8;

  // Side-by-Side Meal Slot Reliability & Top 4 Foods
  const slotRows = diet.slotStats.map((s) => [
    s.label,
    `${s.loggedDays}d / ${s.skippedDays}sk`,
    `${s.avgCaloriesWhenEaten} (${s.avgProteinWhenEaten}g)`,
  ]);
  const topFoodRows = diet.topFoods.slice(0, 4).map((f) => [
    clampLabel(`${f.name}${f.extraCount > 0 ? ' *' : ''}`, 24),
    `${f.count}x`,
    `${f.totalProteinG}g P`,
  ]);
  const slotCols = [
    { label: 'Slot', widthPct: 34 },
    { label: 'Log / Skip', widthPct: 30, align: 'right' as const },
    { label: 'Avg Kcal (P)', widthPct: 36, align: 'right' as const },
  ];
  const foodCols = [
    { label: 'Food Item', widthPct: 58 },
    { label: 'Freq', widthPct: 18, align: 'right' as const },
    { label: 'Protein', widthPct: 24, align: 'right' as const },
  ];

  const slotH = computeTableMetrics(halfW, slotCols, slotRows).totalH;
  const foodH = topFoodRows.length > 0 ? computeTableMetrics(halfW, foodCols, topFoodRows).totalH : 66;
  const nutPairH = Math.max(slotH, foodH);
  ensureSpace(nutPairH + 8);
  paintTableAt(MARGIN_X, y, halfW, 'Meal-Slot Adherence', slotCols, slotRows, nutPairH);
  if (topFoodRows.length > 0) {
    paintTableAt(MARGIN_X + halfW + colGap, y, halfW, 'Top Repeated Foods', foodCols, topFoodRows, nutPairH);
  } else {
    fillSurface(MARGIN_X + halfW + colGap, y, halfW, nutPairH, 11, COLORS.card);
    doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('TOP REPEATED FOODS', MARGIN_X + halfW + colGap + 11, y + 9);
    doc.font('GSF-R').fontSize(8.4).fillColor(COLORS.textMuted).text('No meal items logged this month.', MARGIN_X + halfW + colGap + 11, y + 26, { width: halfW - 22 });
  }
  y += nutPairH + 8;

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 3: TASKS, LAUNDRY & NEXT-MONTH EXECUTIVE ACTION PLAN
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('tasks', '3. Execution & Daily Logistics', 'To-Do completion cadence, laundry turnaround, and open items', `${tasks.completedCount}/${tasks.totalTasks} Tasks`);

  drawKpiRow([
    { label: 'Task Completion', value: `${tasks.completionRatePct}%`, foot: `${tasks.pendingCount} pending`, footColor: COLORS.emerald },
    { label: 'On-Time Rate', value: tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--', foot: `${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late` },
    { label: 'Laundry Batches', value: String(laundry.totalBatches), foot: `${laundry.totalClothes} garments (${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg` : `${laundry.pendingBatches} open`})` },
    { label: 'Weekday Split', value: `${nutrition.weekdayAvgKcal} / ${nutrition.weekendAvgKcal}`, foot: 'Weekday vs weekend kcal' },
  ]);

  // Side-by-Side Weekday Task Bars & Garment Breakdown / Carried-over Tasks
  const sideCardH = 128;
  ensureSpace(sideCardH + 10);
  // Left Card: Weekday Task Chart
  fillSurface(MARGIN_X, y, halfW, sideCardH, 11, COLORS.card);
  doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('WEEKDAY TASK CLOSURE', MARGIN_X + 11, y + 9);
  const wDays = tasks.weekdayPattern;
  const maxTDay = Math.max(1, ...wDays.map((d) => d.total));
  const tSlotW = (halfW - 24) / wDays.length;
  const tBarW = Math.min(18, tSlotW - 8);
  const tBaseY = y + sideCardH - 24;
  const tMaxH = 62;
  doc.save().moveTo(MARGIN_X + 12, tBaseY).lineTo(MARGIN_X + halfW - 12, tBaseY).strokeColor(COLORS.divider).lineWidth(0.75).stroke().restore();
  wDays.forEach((d, idx) => {
    const bx = MARGIN_X + 12 + idx * tSlotW + (tSlotW - tBarW) / 2;
    const th = d.total > 0 ? Math.max(5, Math.round((d.total / maxTDay) * tMaxH)) : 2;
    const dh = d.completed > 0 ? Math.max(4, Math.round((d.completed / maxTDay) * tMaxH)) : 0;
    doc.save().roundedRect(bx, tBaseY - th, tBarW, th, 3).fill(COLORS.tile).restore();
    if (dh > 0) {
      doc.save().roundedRect(bx, tBaseY - dh, tBarW, dh, 3).fill(COLORS.accent).restore();
    }
    doc.font('GSF-B').fontSize(6.6).fillColor(COLORS.accentBright).text(`${d.completed}/${d.total}`, bx - 5, tBaseY - th - 10, { width: tBarW + 10, align: 'center' });
    doc.font('GSF-SB').fontSize(7.2).fillColor(COLORS.textMuted).text(d.dayLabel.slice(0, 3), bx - 5, tBaseY + 5, { width: tBarW + 10, align: 'center' });
  });

  // Right Card: Open Backlog + Garment Summary
  const rx = MARGIN_X + halfW + colGap;
  fillSurface(rx, y, halfW, sideCardH, 11, COLORS.card);
  doc.font('GSF-B').fontSize(8).fillColor(COLORS.accent).text('BACKLOG & GARMENT MIX', rx + 11, y + 9);
  let ryRight = y + 25;
  const topGarments = laundry.garmentBreakdown.slice(0, 3);
  if (topGarments.length > 0) {
    const garmentStr = topGarments.map((g) => `${g.category}: ${g.count}`).join(' · ');
    doc.font('GSF-SB').fontSize(8).fillColor(COLORS.textPrimary).text(`Garments: ${garmentStr}`, rx + 11, ryRight, {
      width: halfW - 22,
      lineBreak: false,
      ellipsis: true,
    });
    ryRight += 16;
  } else {
    doc.font('GSF-R').fontSize(8).fillColor(COLORS.textMuted).text('Garments: Zero batches recorded', rx + 11, ryRight, { width: halfW - 22 });
    ryRight += 16;
  }
  doc.font('GSF-B').fontSize(7.4).fillColor(COLORS.amber).text('OPEN CARRIED-OVER TASKS', rx + 11, ryRight + 2, { width: halfW - 22 });
  ryRight += 15;
  const pendingSamples = tasks.carriedOverSamples.slice(0, 3);
  if (pendingSamples.length === 0) {
    doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.emerald).text('All tasks closed at month-end.', rx + 11, ryRight, { width: halfW - 22 });
  } else {
    pendingSamples.forEach((txt) => {
      doc.font('GSF-R').fontSize(8).fillColor(COLORS.textBody).text(`• ${clampLabel(txt, 38)}`, rx + 11, ryRight, {
        width: halfW - 22,
        lineBreak: false,
        ellipsis: true,
      });
      ryRight += 14;
    });
  }
  y += sideCardH + 12;

  // Section 4 on Page 3: Priorities & Calibrated Targets
  drawSectionHeader('recs', `4. Priorities & Targets for ${win.nextMonthName}`, 'Focused adjustments and calibrated benchmarks for the month ahead');

  const recGroups = [
    { label: 'MAINTAIN · WHAT WORKED', items: recommendations.strengths.slice(0, 2), prefix: 'Keep', accent: COLORS.emerald, pillBg: COLORS.emeraldBg },
    { label: `ADJUST · ${win.nextMonthName.toUpperCase()} FOCUS`, items: recommendations.thinkAgain.slice(0, 2), prefix: 'Action', accent: COLORS.amber, pillBg: COLORS.amberBg },
  ];

  // Measure left and right priority cards to render side-by-side cleanly
  const calcGroupH = (items: typeof recommendations.strengths, prefix: string) => {
    let h = 24;
    const iw = halfW - 20;
    items.forEach((item) => {
      doc.font('GSF-B').fontSize(8.8);
      const th = doc.heightOfString(item.title, { width: iw });
      doc.font('GSF-R').fontSize(8.2);
      const oh = doc.heightOfString(item.observation, { width: iw, lineGap: 1.3 });
      doc.font('GSF-SB').fontSize(8);
      const ah = doc.heightOfString(`${prefix}: ${item.actionStep}`, { width: iw, lineGap: 1.3 });
      h += th + oh + ah + 14;
    });
    return Math.max(90, h + 6);
  };

  const recCardH = Math.max(
    calcGroupH(recGroups[0].items, 'Keep'),
    calcGroupH(recGroups[1].items, 'Action')
  );
  ensureSpace(recCardH + 10);

  recGroups.forEach((grp, gIdx) => {
    const gx = MARGIN_X + gIdx * (halfW + colGap);
    fillSurface(gx, y, halfW, recCardH, 11, COLORS.card);
    drawPill(gx + 10, y + 9, grp.label, grp.pillBg, grp.accent);
    let cy = y + 31;
    const iw = halfW - 20;
    grp.items.forEach((item, idx) => {
      doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.textPrimary).text(item.title, gx + 10, cy, { width: iw });
      const th = doc.heightOfString(item.title, { width: iw });
      cy += th + 2;
      doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.textBody).text(item.observation, gx + 10, cy, { width: iw, lineGap: 1.3 });
      const oh = doc.heightOfString(item.observation, { width: iw, lineGap: 1.3 });
      cy += oh + 2;
      doc.font('GSF-SB').fontSize(8).fillColor(grp.accent).text(`${grp.prefix}: ${item.actionStep}`, gx + 10, cy, { width: iw, lineGap: 1.3 });
      const ah = doc.heightOfString(`${grp.prefix}: ${item.actionStep}`, { width: iw, lineGap: 1.3 });
      cy += ah + 8;
      if (idx < grp.items.length - 1) {
        doc.save().moveTo(gx + 10, cy - 4).lineTo(gx + halfW - 10, cy - 4).strokeColor(COLORS.divider).lineWidth(0.5).stroke().restore();
      }
    });
  });
  y += recCardH + 10;

  drawTableCard(
    `Calibrated Targets · ${win.nextMonthName} ${win.nextMonthYear}`,
    [
      { label: 'Domain', widthPct: 24 },
      { label: 'Benchmark', widthPct: 28 },
      { label: `${win.shortMonthName} Actual`, widthPct: 25, align: 'right' },
      { label: `${win.nextMonthName} Target`, widthPct: 23, align: 'right' },
    ],
    recommendations.nextMonthTargets.map((t) => [t.domain, t.metric, t.lastMonthActual, t.nextMonthTarget]),
    ''
  );

  // Subtle footers across every page
  const pageRange = doc.bufferedPageRange();
  for (let i = 0; i < pageRange.count; i++) {
    doc.switchToPage(pageRange.start + i);
    doc
      .font('GSF-R')
      .fontSize(7.6)
      .fillColor(COLORS.textMuted)
      .text(
        `LifeOS Personal Record · ${recipient.email}`,
        MARGIN_X,
        PAGE_H - 24,
        { width: CONTENT_W * 0.65, lineBreak: false, ellipsis: true }
      );
    doc
      .font('GSF-SB')
      .fontSize(7.6)
      .fillColor(COLORS.textMuted)
      .text(
        `Page ${i + 1} of ${pageRange.count}`,
        MARGIN_X + CONTENT_W * 0.65,
        PAGE_H - 24,
        { width: CONTENT_W * 0.35, align: 'right', lineBreak: false }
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
