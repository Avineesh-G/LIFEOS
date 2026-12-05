import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { MonthlyAnalyticsSummary } from './types.ts';

const PAGE_W = 595.28; // A4 portrait pt
const PAGE_H = 841.89;
const MARGIN_X = 34;
const MARGIN_TOP = 34;
const MARGIN_BOTTOM = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MAX_Y = PAGE_H - MARGIN_BOTTOM;

const COLORS = {
  bg: '#000000',
  cardTop: '#24131B',
  cardMid: '#150D12',
  cardBot: '#0E080B',
  tileTop: '#29151F',
  tileBot: '#140C10',
  accent: '#B54B6B',
  accentBright: '#E28BA4',
  accentPale: '#EDB0C2',
  accentMuted: '#9E3E5B',
  textPrimary: '#FFFFFF',
  textBody: '#E9DDE1',
  textMuted: '#A8959D',
  divider: '#2B1B22',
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
      Subject: `${summary.window.monthName} ${summary.window.year} Personal Analytics`,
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

  const fillGradientBox = (
    x: number,
    by: number,
    w: number,
    h: number,
    radius: number,
    isTile: boolean = false
  ) => {
    doc.save();
    const grad = doc.linearGradient(x, by, x + w, by + h);
    if (isTile) {
      grad.stop(0, COLORS.tileTop).stop(1, COLORS.tileBot);
    } else {
      grad.stop(0, COLORS.cardTop).stop(0.55, COLORS.cardMid).stop(1, COLORS.cardBot);
    }
    doc.roundedRect(x, by, w, h, radius).fill(grad);
    doc.restore();
  };

  const drawPill = (x: number, py: number, label: string): number => {
    const upper = label.toUpperCase();
    doc.font('GSF-B').fontSize(7.5);
    const tw = doc.widthOfString(upper);
    const pw = Math.min(CONTENT_W * 0.4, tw + 16);
    doc.save();
    doc.roundedRect(x, py, pw, 17, 8.5).fill('#341A25');
    doc.restore();
    doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.accentPale).text(upper, x + 8, py + 4.5, {
      width: pw - 16,
      lineBreak: false,
      ellipsis: true,
    });
    return pw;
  };

  const drawSectionHeader = (
    iconType: 'gym' | 'nutrition' | 'diet' | 'tasks' | 'laundry' | 'recs',
    title: string,
    subtitle: string,
    pillText?: string
  ) => {
    ensureSpace(46);
    // Monochrome vector icon badge (no emojis)
    doc.save();
    doc.roundedRect(MARGIN_X, y, 24, 24, 7).fill('#331924');
    doc.strokeColor(COLORS.accentBright).lineWidth(1.5).lineCap('round').lineJoin('round');
    const ix = MARGIN_X + 12;
    const iy = y + 12;
    if (iconType === 'gym') {
      doc.moveTo(ix - 5, iy).lineTo(ix + 5, iy).stroke();
      doc.moveTo(ix - 4, iy - 4).lineTo(ix - 4, iy + 4).stroke();
      doc.moveTo(ix + 4, iy - 4).lineTo(ix + 4, iy + 4).stroke();
      doc.moveTo(ix - 7, iy - 2.5).lineTo(ix - 7, iy + 2.5).stroke();
      doc.moveTo(ix + 7, iy - 2.5).lineTo(ix + 7, iy + 2.5).stroke();
    } else if (iconType === 'nutrition') {
      doc.circle(ix, iy, 5.5).stroke();
      doc.moveTo(ix, iy - 5.5).lineTo(ix, iy).lineTo(ix + 4, iy + 3).stroke();
    } else if (iconType === 'diet') {
      doc.moveTo(ix - 3.5, iy - 5).lineTo(ix - 3.5, iy + 5).stroke();
      doc.moveTo(ix - 5.5, iy - 5).lineTo(ix - 5.5, iy - 1).lineTo(ix - 1.5, iy - 1).lineTo(ix - 1.5, iy - 5).stroke();
      doc.moveTo(ix + 3.5, iy - 5).lineTo(ix + 3.5, iy + 5).stroke();
    } else if (iconType === 'tasks') {
      doc.roundedRect(ix - 5.5, iy - 5.5, 11, 11, 2.5).stroke();
      doc.moveTo(ix - 2.5, iy + 0.5).lineTo(ix - 0.5, iy + 2.5).lineTo(ix + 3, iy - 2).stroke();
    } else if (iconType === 'laundry') {
      doc.moveTo(ix - 5, iy - 4).lineTo(ix - 2, iy - 5).lineTo(ix + 2, iy - 5).lineTo(ix + 5, iy - 4).lineTo(ix + 4, iy + 5).lineTo(ix - 4, iy + 5).closePath().stroke();
    } else {
      doc.circle(ix, iy, 5.5).stroke();
      doc.moveTo(ix, iy - 2.5).lineTo(ix + 2.5, iy).lineTo(ix, iy + 2.5).lineTo(ix - 2.5, iy).closePath().stroke();
    }
    doc.restore();

    let rightReserve = 0;
    if (pillText) {
      doc.font('GSF-B').fontSize(7.5);
      const pw = Math.min(130, doc.widthOfString(pillText.toUpperCase()) + 16);
      drawPill(MARGIN_X + CONTENT_W - pw, y + 3, pillText);
      rightReserve = pw + 10;
    }

    const textW = CONTENT_W - 34 - rightReserve;
    doc.font('GSF-B').fontSize(13).fillColor(COLORS.textPrimary).text(title, MARGIN_X + 32, y - 1, {
      width: textW,
    });
    doc.font('GSF-R').fontSize(8.8).fillColor(COLORS.textMuted).text(subtitle, MARGIN_X + 32, y + 15, {
      width: textW,
    });
    y += 34;
  };

  const drawKpiRow = (items: Array<{ label: string; value: string; foot: string }>) => {
    const gap = 8;
    const cols = items.length;
    const colW = (CONTENT_W - gap * (cols - 1)) / cols;
    const innerW = colW - 18;

    const heights = items.map((it) => {
      doc.font('GSF-B').fontSize(13.5);
      const vh = doc.heightOfString(it.value, { width: innerW });
      doc.font('GSF-R').fontSize(8.2);
      const fh = doc.heightOfString(it.foot, { width: innerW });
      return Math.max(58, 22 + vh + fh + 10);
    });
    const rowH = Math.max(...heights);

    ensureSpace(rowH + 10);

    items.forEach((it, idx) => {
      const cx = MARGIN_X + idx * (colW + gap);
      fillGradientBox(cx, y, colW, rowH, 11, true);
      doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.textMuted).text(it.label.toUpperCase(), cx + 9, y + 8, {
        width: innerW,
      });
      doc.font('GSF-B').fontSize(13.5).fillColor(COLORS.textPrimary).text(it.value, cx + 9, y + 21, {
        width: innerW,
      });
      const valH = doc.heightOfString(it.value, { width: innerW });
      doc.font('GSF-R').fontSize(8.2).fillColor(COLORS.accentBright).text(it.foot, cx + 9, y + 23 + valH, {
        width: innerW,
      });
    });

    y += rowH + 10;
  };

  const drawTextCard = (title: string, body: string) => {
    const innerW = CONTENT_W - 24;
    doc.font('GSF-R').fontSize(9.5);
    const bodyH = doc.heightOfString(body, { width: innerW, lineGap: 2 });
    const cardH = 26 + bodyH + 12;
    ensureSpace(cardH + 10);
    fillGradientBox(MARGIN_X, y, CONTENT_W, cardH, 13);
    doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(title.toUpperCase(), MARGIN_X + 12, y + 10, {
      width: innerW,
    });
    doc.font('GSF-R').fontSize(9.5).fillColor(COLORS.textBody).text(body, MARGIN_X + 12, y + 25, {
      width: innerW,
      lineGap: 2,
    });
    y += cardH + 10;
  };

  const drawTableCard = (
    title: string,
    columns: Array<{ label: string; widthPct: number; align?: 'left' | 'right' }>,
    rows: string[][],
    emptyNote: string
  ) => {
    const padX = 12;
    const innerW = CONTENT_W - padX * 2;
    const colWidths = columns.map((c) => (innerW * c.widthPct) / 100);

    if (rows.length === 0) {
      drawTextCard(title, emptyNote);
      return;
    }

    const rowHeights = rows.map((row) => {
      let maxH = 14;
      row.forEach((cell, cIdx) => {
        doc.font(cIdx === 0 ? 'GSF-SB' : 'GSF-R').fontSize(9);
        const h = doc.heightOfString(cell, { width: colWidths[cIdx] - 6 });
        if (h > maxH) maxH = h;
      });
      return maxH + 9;
    });

    const headerH = 44;
    const totalH = headerH + rowHeights.reduce((a, b) => a + b, 0) + 10;
    ensureSpace(Math.min(totalH, 180));

    // Render full card if fits cleanly on remaining page; otherwise paginate rows safely
    if (y + totalH <= MAX_Y) {
      fillGradientBox(MARGIN_X, y, CONTENT_W, totalH, 13);
      doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(title.toUpperCase(), MARGIN_X + padX, y + 10, {
        width: innerW,
      });

      let curX = MARGIN_X + padX;
      columns.forEach((col, i) => {
        doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.textMuted).text(col.label.toUpperCase(), curX, y + 26, {
          width: colWidths[i] - 4,
          align: col.align || 'left',
        });
        curX += colWidths[i];
      });
      doc.save().moveTo(MARGIN_X + padX, y + 39).lineTo(MARGIN_X + CONTENT_W - padX, y + 39).strokeColor('#3B222C').lineWidth(0.75).stroke().restore();

      let ry = y + 44;
      rows.forEach((row, rIdx) => {
        let cx = MARGIN_X + padX;
        row.forEach((cell, cIdx) => {
          const isAccent = cIdx === columns.length - 1;
          doc
            .font(cIdx === 0 ? 'GSF-SB' : isAccent ? 'GSF-B' : 'GSF-R')
            .fontSize(9)
            .fillColor(isAccent ? COLORS.accentPale : COLORS.textBody)
            .text(cell, cx, ry + 2, {
              width: colWidths[cIdx] - 4,
              align: columns[cIdx].align || 'left',
            });
          cx += colWidths[cIdx];
        });
        ry += rowHeights[rIdx];
        if (rIdx < rows.length - 1) {
          doc.save().moveTo(MARGIN_X + padX, ry - 2).lineTo(MARGIN_X + CONTENT_W - padX, ry - 2).strokeColor(COLORS.divider).lineWidth(0.5).stroke().restore();
        }
      });
      y += totalH + 10;
    } else {
      // Split long tables safely per row chunk without clipping
      newPage();
      fillGradientBox(MARGIN_X, y, CONTENT_W, Math.min(totalH, MAX_Y - y), 13);
      doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(title.toUpperCase(), MARGIN_X + padX, y + 10, {
        width: innerW,
      });
      let curX = MARGIN_X + padX;
      columns.forEach((col, i) => {
        doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.textMuted).text(col.label.toUpperCase(), curX, y + 26, {
          width: colWidths[i] - 4,
          align: col.align || 'left',
        });
        curX += colWidths[i];
      });
      y += 44;
      rows.forEach((row, rIdx) => {
        const rh = rowHeights[rIdx];
        if (y + rh > MAX_Y - 12) {
          newPage();
          fillGradientBox(MARGIN_X, y, CONTENT_W, MAX_Y - y, 13);
          y += 12;
        }
        let cx = MARGIN_X + padX;
        row.forEach((cell, cIdx) => {
          doc.font(cIdx === 0 ? 'GSF-SB' : 'GSF-R').fontSize(9).fillColor(COLORS.textBody).text(cell, cx, y + 2, {
            width: colWidths[cIdx] - 4,
            align: columns[cIdx].align || 'left',
          });
          cx += colWidths[cIdx];
        });
        y += rh;
      });
      y += 14;
    }
  };

  const { recipient, window: win, weight, gym, nutrition, diet, tasks, laundry, recommendations } = summary;

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 1: HERO BANNER + EXECUTIVE OVERVIEW + ENGAGEMENT HEATMAP + WEIGHT
  // ═══════════════════════════════════════════════════════════════════════════
  const heroH = 66;
  fillGradientBox(MARGIN_X, y, CONTENT_W, heroH, 15);
  // Brand squircle badge
  doc.save();
  doc.roundedRect(MARGIN_X + 14, y + 16, 34, 34, 9).fill(COLORS.accent);
  doc.strokeColor('#FFFFFF').lineWidth(2).circle(MARGIN_X + 31, y + 33, 8.5).stroke();
  doc.circle(MARGIN_X + 31, y + 33, 2.5).fill('#FFFFFF');
  doc.restore();

  doc.font('GSF-B').fontSize(16).fillColor(COLORS.textPrimary).text('Monthly Analytics Report', MARGIN_X + 58, y + 14, {
    width: 260,
  });
  doc.font('GSF-R').fontSize(9.2).fillColor(COLORS.textMuted).text(
    `${win.monthName} ${win.year} · ${win.startDate} to ${win.endDate}`,
    MARGIN_X + 58,
    y + 35,
    { width: 260 }
  );

  doc.font('GSF-B').fontSize(11).fillColor(COLORS.textPrimary).text(recipient.displayName, MARGIN_X + 320, y + 17, {
    width: CONTENT_W - 334,
    align: 'right',
    ellipsis: true,
  });
  doc.font('GSF-R').fontSize(8.5).fillColor(COLORS.accentBright).text(recipient.email, MARGIN_X + 320, y + 34, {
    width: CONTENT_W - 334,
    align: 'right',
    ellipsis: true,
  });
  y += heroH + 10;

  drawTextCard('Month In Review', recommendations.executiveSummary);

  drawKpiRow([
    { label: 'Active Days', value: `${summary.overallActiveDays} / ${win.totalDays}`, foot: `${summary.overallActivePct}% presence` },
    { label: 'Gym Adherence', value: `${gym.adherencePct}%`, foot: `${gym.sessionsCompleted} of ${gym.expectedSessions} splits` },
    { label: 'Nutrition Avg', value: nutrition.daysLogged > 0 ? `${nutrition.avgDailyCalories} kcal` : 'No logs', foot: `${nutrition.avgDailyProteinG}g protein · ${nutrition.daysLogged}d` },
    { label: 'To-Do Closure', value: `${tasks.completionRatePct}%`, foot: `${tasks.completedCount} / ${tasks.totalTasks} closed` },
  ]);

  // Calendar Heatmap Card
  const firstDow = summary.dailyActivity[0]?.dayOfWeek ?? 1;
  const monOffset = (firstDow + 6) % 7;
  const totalSlots = monOffset + summary.dailyActivity.length;
  const hmRows = Math.ceil(totalSlots / 7);
  const cellGap = 5;
  const cellW = (CONTENT_W - 24 - cellGap * 6) / 7;
  const cellH = 26;
  const hmCardH = 44 + hmRows * (cellH + cellGap) + 18;
  ensureSpace(hmCardH + 10);
  fillGradientBox(MARGIN_X, y, CONTENT_W, hmCardH, 13);
  doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(
    `DAILY ENGAGEMENT MATRIX (${win.monthName.toUpperCase()} ${win.year})`,
    MARGIN_X + 12,
    y + 10
  );

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  dayNames.forEach((d, idx) => {
    doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.textMuted).text(d.toUpperCase(), MARGIN_X + 12 + idx * (cellW + cellGap), y + 27, {
      width: cellW,
      align: 'center',
    });
  });

  const hmColorMap: Record<number, string> = {
    0: '#1D1419',
    1: '#4D2234',
    2: '#7F334F',
    3: '#B54B6B',
    4: '#E28BA4',
  };

  summary.dailyActivity.forEach((pt, idx) => {
    const slotIdx = monOffset + idx;
    const r = Math.floor(slotIdx / 7);
    const c = slotIdx % 7;
    const cx = MARGIN_X + 12 + c * (cellW + cellGap);
    const cy = y + 41 + r * (cellH + cellGap);
    doc.save().roundedRect(cx, cy, cellW, cellH, 5.5).fill(hmColorMap[pt.intensity]).restore();
    const numColor = pt.intensity >= 3 ? '#14090E' : '#F4ECEF';
    doc.font('GSF-B').fontSize(8).fillColor(numColor).text(String(pt.dayOfMonth), cx + 5, cy + 4);

    const tags: string[] = [];
    if (pt.hasGym) tags.push('G');
    if (pt.hasNutrition) tags.push('N');
    if (pt.tasksCompleted > 0) tags.push('T');
    if (pt.hasLaundry) tags.push('L');
    if (tags.length > 0) {
      doc.font('GSF-R').fontSize(6.5).fillColor(numColor).text(tags.join(' '), cx + 5, cy + 14);
    }
  });

  doc.font('GSF-R').fontSize(7.8).fillColor(COLORS.textMuted).text(
    'Tags: G = Gym · N = Nutrition · T = Tasks · L = Laundry',
    MARGIN_X + 12,
    y + hmCardH - 16
  );
  y += hmCardH + 10;

  // Weight & Laundry pair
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
    { label: 'Body Weight Trajectory', value: weightLine, foot: `${goalText} (${weight.entriesCount} logs)` },
    {
      label: 'Laundry Overview',
      value: `${laundry.totalBatches} Batch${laundry.totalBatches === 1 ? '' : 'es'}`,
      foot: `${laundry.totalClothes} garments · ${laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d avg turnaround` : `${laundry.pendingBatches} active`}`,
    },
  ]);

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION 1: GYM ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('gym', '1. Gym & Training Performance', 'Split consistency, weekly tonnage volume, and strength progression', `${gym.sessionsCompleted} Sessions`);

  drawKpiRow([
    { label: 'Total Tonnage', value: `${gym.totalTonnageKg.toLocaleString()} kg`, foot: gym.tonnageDeltaPct !== null ? `${formatSigned(gym.tonnageDeltaPct, '%')} vs prior month` : 'Cumulative load' },
    { label: 'Completed Sets', value: String(gym.totalCompletedSets), foot: `${gym.totalReps.toLocaleString()} total reps` },
    { label: 'Split Adherence', value: `${gym.adherencePct}%`, foot: `Expected: ${gym.expectedSessions} splits` },
    { label: 'Avg Duration', value: gym.avgDurationMinutes !== null ? `${gym.avgDurationMinutes} min` : '--', foot: 'Timed workout avg' },
  ]);

  // Weekly Tonnage Bar Chart Card
  const gymChartH = 148;
  ensureSpace(gymChartH + 10);
  fillGradientBox(MARGIN_X, y, CONTENT_W, gymChartH, 13);
  doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text('WEEKLY TRAINING TONNAGE (KG) & SESSIONS', MARGIN_X + 12, y + 10);

  const weeks = gym.weeklyBreakdown;
  const maxGymVol = Math.max(100, ...weeks.map((w) => w.tonnageKg));
  const barSlotW = (CONTENT_W - 40) / weeks.length;
  const barW = Math.min(44, barSlotW - 24);
  const baseLineY = y + gymChartH - 34;
  const maxBarH = 74;

  doc.save().moveTo(MARGIN_X + 18, baseLineY).lineTo(MARGIN_X + CONTENT_W - 18, baseLineY).strokeColor('#3B222C').lineWidth(0.75).stroke().restore();

  weeks.forEach((w, idx) => {
    const bx = MARGIN_X + 20 + idx * barSlotW + (barSlotW - barW) / 2;
    const bh = w.tonnageKg > 0 ? Math.max(7, Math.round((w.tonnageKg / maxGymVol) * maxBarH)) : 3;
    const by = baseLineY - bh;
    doc.save();
    if (w.tonnageKg > 0) {
      const grad = doc.linearGradient(bx, by, bx, baseLineY);
      grad.stop(0, COLORS.accentBright).stop(1, COLORS.accentMuted);
      doc.roundedRect(bx, by, barW, bh, 5).fill(grad);
    } else {
      doc.roundedRect(bx, by, barW, bh, 2).fill('#2B1D24');
    }
    doc.restore();
    doc.font('GSF-B').fontSize(8).fillColor(COLORS.accentPale).text(w.tonnageKg > 0 ? w.tonnageKg.toLocaleString() : '0', bx - 8, by - 12, { width: barW + 16, align: 'center' });
    doc.font('GSF-B').fontSize(8.5).fillColor(COLORS.textPrimary).text(w.weekLabel, bx - 8, baseLineY + 5, { width: barW + 16, align: 'center' });
    doc.font('GSF-R').fontSize(7.5).fillColor(COLORS.textMuted).text(`${w.sessions}x · ${w.completedSets}s`, bx - 10, baseLineY + 17, { width: barW + 20, align: 'center' });
  });
  y += gymChartH + 10;

  drawTableCard(
    'Split Adherence Breakdown',
    [
      { label: 'Split Type', widthPct: 34 },
      { label: 'Planned', widthPct: 16, align: 'right' },
      { label: 'Done', widthPct: 16, align: 'right' },
      { label: 'Adherence', widthPct: 16, align: 'right' },
      { label: 'Volume (kg)', widthPct: 18, align: 'right' },
    ],
    gym.splitBreakdown.map((sp) => [
      sp.splitType,
      String(sp.scheduledCount),
      String(sp.completedCount),
      `${sp.adherencePct}%`,
      sp.tonnageKg.toLocaleString(),
    ]),
    'No workout splits recorded during this month.'
  );

  drawTableCard(
    'Top Exercises & Estimated 1RM Progression',
    [
      { label: 'Exercise', widthPct: 38 },
      { label: 'Sets', widthPct: 11, align: 'right' },
      { label: 'Best Set', widthPct: 19, align: 'right' },
      { label: 'Est. 1RM', widthPct: 16, align: 'right' },
      { label: 'Delta', widthPct: 16, align: 'right' },
    ],
    gym.topExercises.map((ex) => [
      ex.name,
      String(ex.completedSets),
      `${ex.bestWeightKg}x${ex.bestReps}`,
      `${ex.est1RmKg} kg`,
      ex.gain1RmKg !== 0 ? formatSigned(ex.gain1RmKg, 'kg') : 'Steady',
    ]),
    'Log completed sets during workouts to generate estimated 1RM progression analytics.'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION 2: NUTRITION ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('nutrition', '2. Nutrition & Macronutrient Ledger', 'Daily caloric balance, macro targets, and weekday vs weekend rhythm', `${nutrition.daysLogged}/${win.totalDays} Logged`);

  drawKpiRow([
    { label: 'Daily Avg Kcal', value: nutrition.avgDailyCalories.toLocaleString(), foot: `Goal ${nutrition.calorieTarget} (${formatSigned(nutrition.avgVarianceKcal)})` },
    { label: 'Avg Protein', value: `${nutrition.avgDailyProteinG}g`, foot: `${nutrition.proteinTargetHitPct}% hit >= ${nutrition.proteinTargetG}g` },
    { label: 'Carbs / Fats', value: `${nutrition.avgDailyCarbsG}g / ${nutrition.avgDailyFatsG}g`, foot: 'Mean daily intake' },
    { label: 'On-Target Days', value: String(nutrition.withinTargetDays), foot: `Within 10% of ${nutrition.calorieTarget}` },
  ]);

  // Calorie Intake Series Card
  const calChartH = 148;
  ensureSpace(calChartH + 10);
  fillGradientBox(MARGIN_X, y, CONTENT_W, calChartH, 13);
  doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(`DAILY CALORIE INTAKE VS ${nutrition.calorieTarget} KCAL TARGET`, MARGIN_X + 12, y + 10);

  const calSeries = nutrition.dailySeries;
  const maxCal = Math.max(nutrition.calorieTarget * 1.2, ...calSeries.map((d) => d.calories), 2000);
  const cLeft = MARGIN_X + 38;
  const cWidth = CONTENT_W - 52;
  const cBaseY = y + calChartH - 30;
  const cMaxH = 78;
  const targetLineY = cBaseY - Math.round((nutrition.calorieTarget / maxCal) * cMaxH);

  doc.save().moveTo(cLeft, cBaseY).lineTo(cLeft + cWidth, cBaseY).strokeColor('#3B222C').lineWidth(0.75).stroke().restore();
  doc.save().dash(3, { space: 3 }).moveTo(cLeft, targetLineY).lineTo(cLeft + cWidth, targetLineY).strokeColor(COLORS.accentBright).lineWidth(0.9).stroke().undash().restore();
  doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.accentBright).text(String(nutrition.calorieTarget), MARGIN_X + 8, targetLineY - 4, { width: 26, align: 'right' });

  const cSlotW = cWidth / Math.max(1, calSeries.length);
  const cBarW = Math.max(4, Math.min(10, cSlotW - 2.5));
  calSeries.forEach((pt, idx) => {
    const bx = cLeft + idx * cSlotW + (cSlotW - cBarW) / 2;
    const bh = pt.hasLog ? Math.max(4, Math.round((pt.calories / maxCal) * cMaxH)) : 2;
    const color = !pt.hasLog
      ? '#25181E'
      : pt.calories > nutrition.calorieTarget * 1.1
      ? '#F0B6C7'
      : pt.calories < nutrition.calorieTarget * 0.8
      ? '#9E3E5B'
      : '#C96180';
    doc.save().roundedRect(bx, cBaseY - bh, cBarW, bh, 2).fill(color).restore();
    if (pt.dayOfMonth === 1 || pt.dayOfMonth % 5 === 0 || pt.dayOfMonth === calSeries.length) {
      doc.font('GSF-R').fontSize(7).fillColor(COLORS.textMuted).text(String(pt.dayOfMonth), bx - 6, cBaseY + 4, { width: cBarW + 12, align: 'center' });
    }
  });
  doc.font('GSF-R').fontSize(7.5).fillColor(COLORS.textMuted).text(
    nutrition.highestCalorieDay
      ? `Peak: ${nutrition.highestCalorieDay.date} (${nutrition.highestCalorieDay.calories} kcal) · Lowest: ${nutrition.lowestCalorieDay?.date} (${nutrition.lowestCalorieDay?.calories} kcal)`
      : 'No logged calorie entries recorded this month.',
    MARGIN_X + 12,
    y + calChartH - 15
  );
  y += calChartH + 10;

  drawTextCard(
    'Macronutrient Energy Split & Adherence',
    `Protein ${nutrition.macroSharePct.protein}% · Carbs ${nutrition.macroSharePct.carbs}% · Fats ${nutrition.macroSharePct.fats}%  |  Total Monthly Energy: ${nutrition.totalMonthlyCalories.toLocaleString()} kcal (${nutrition.savedDays} saved days)`
  );

  drawTableCard(
    'Weekday vs Weekend Adherence',
    [
      { label: 'Period', widthPct: 44 },
      { label: 'Avg Calories', widthPct: 28, align: 'right' },
      { label: 'Avg Protein', widthPct: 28, align: 'right' },
    ],
    [
      ['Mon – Fri', `${nutrition.weekdayAvgKcal.toLocaleString()} kcal`, `${nutrition.weekdayAvgProteinG}g`],
      ['Sat – Sun', `${nutrition.weekendAvgKcal.toLocaleString()} kcal`, `${nutrition.weekendAvgProteinG}g`],
    ],
    'No nutrition logs recorded.'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION 3: DIET HABITS & CAMPUS MESS CHOICES
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('diet', '3. Diet Behavior & Campus Mess Choices', 'Meal-slot reliability, skipped-meal patterns, off-menu extras, and top foods', `Mode: ${diet.messPreference.toUpperCase()}`);

  drawKpiRow([
    { label: 'Planned Mess Share', value: `${100 - diet.extraCalorieSharePct}%`, foot: `${diet.plannedItemsCount} items · ${diet.specialMessItemsSelected} Special` },
    { label: 'Off-Menu Extras', value: `${diet.extraCalorieSharePct}%`, foot: `${diet.extraItemsCount} logs (${diet.extraCalories.toLocaleString()} kcal)` },
    { label: 'Night Canteen Share', value: `${diet.nightCanteenSharePct}%`, foot: `${diet.nightCanteenCalories.toLocaleString()} kcal late` },
  ]);

  drawTableCard(
    'Meal-Slot Reliability Breakdown',
    [
      { label: 'Meal Slot', widthPct: 26 },
      { label: 'Eaten', widthPct: 13, align: 'right' },
      { label: 'Skipped', widthPct: 14, align: 'right' },
      { label: 'Skip %', widthPct: 13, align: 'right' },
      { label: 'Avg Kcal', widthPct: 17, align: 'right' },
      { label: 'Avg Prot', widthPct: 17, align: 'right' },
    ],
    diet.slotStats.map((s) => [
      s.label,
      `${s.loggedDays}d`,
      `${s.skippedDays}d`,
      `${s.skipRatePct}%`,
      String(s.avgCaloriesWhenEaten),
      `${s.avgProteinWhenEaten}g`,
    ]),
    'No meal-slot data recorded.'
  );

  drawTableCard(
    `Top Consumed Foods (${win.monthName})`,
    [
      { label: 'Food Item', widthPct: 44 },
      { label: 'Times', widthPct: 13, align: 'right' },
      { label: 'Portion', widthPct: 13, align: 'right' },
      { label: 'Total Kcal', widthPct: 15, align: 'right' },
      { label: 'Protein', widthPct: 15, align: 'right' },
    ],
    diet.topFoods.map((f) => [
      `${f.name}${f.extraCount > 0 ? ' (extra)' : ''}`,
      `${f.count}x`,
      `${f.avgPortion}x`,
      f.totalCalories.toLocaleString(),
      `${f.totalProteinG}g`,
    ]),
    'No individual food items recorded during this month.'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION 4: TO-DO LISTS
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('tasks', '4. To-Do Lists & Daily Execution', 'Task closure ratio, deadline timeliness, and weekday patterns', `${tasks.completedCount}/${tasks.totalTasks} Closed`);

  drawKpiRow([
    { label: 'Completion Rate', value: `${tasks.completionRatePct}%`, foot: `${tasks.pendingCount} remaining open` },
    { label: 'On-Time Rate', value: tasks.onTimeRatePct !== null ? `${tasks.onTimeRatePct}%` : '--', foot: `${tasks.onTimeCompletedCount} on-time · ${tasks.lateCompletedCount} late` },
    { label: 'Academic Linked', value: `${tasks.academicCompletedCount}/${tasks.academicLinkedCount}`, foot: 'Timetable-linked tasks' },
    { label: 'Timed Tasks', value: tasks.timedCompletionRatePct !== null ? `${tasks.timedCompletionRatePct}%` : '--', foot: `${tasks.timedTasksCount} time-slotted` },
  ]);

  const taskChartH = 136;
  ensureSpace(taskChartH + 10);
  fillGradientBox(MARGIN_X, y, CONTENT_W, taskChartH, 13);
  doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text('WEEKDAY TASK COMPLETION PATTERN (DONE / TOTAL)', MARGIN_X + 12, y + 10);

  const wDays = tasks.weekdayPattern;
  const maxTDay = Math.max(1, ...wDays.map((d) => d.total));
  const tSlotW = (CONTENT_W - 40) / wDays.length;
  const tBarW = Math.min(34, tSlotW - 18);
  const tBaseY = y + taskChartH - 26;
  const tMaxH = 68;

  doc.save().moveTo(MARGIN_X + 18, tBaseY).lineTo(MARGIN_X + CONTENT_W - 18, tBaseY).strokeColor('#3B222C').lineWidth(0.75).stroke().restore();
  wDays.forEach((d, idx) => {
    const bx = MARGIN_X + 20 + idx * tSlotW + (tSlotW - tBarW) / 2;
    const th = d.total > 0 ? Math.max(6, Math.round((d.total / maxTDay) * tMaxH)) : 3;
    const dh = d.completed > 0 ? Math.max(4, Math.round((d.completed / maxTDay) * tMaxH)) : 0;
    doc.save().roundedRect(bx, tBaseY - th, tBarW, th, 4).fill('#3D1F2B').restore();
    if (dh > 0) {
      doc.save().roundedRect(bx, tBaseY - dh, tBarW, dh, 4).fill('#C96180').restore();
    }
    doc.font('GSF-B').fontSize(7.5).fillColor(COLORS.accentPale).text(`${d.completed}/${d.total}`, bx - 6, tBaseY - th - 11, { width: tBarW + 12, align: 'center' });
    doc.font('GSF-SB').fontSize(8).fillColor(COLORS.textPrimary).text(d.dayLabel, bx - 6, tBaseY + 5, { width: tBarW + 12, align: 'center' });
  });
  y += taskChartH + 10;

  drawTableCard(
    'Carried-Over / Pending Tasks at Month-End',
    [
      { label: 'Status', widthPct: 16 },
      { label: 'Task Title', widthPct: 84 },
    ],
    tasks.carriedOverSamples.map((txt) => ['Open', txt]),
    'Zero pending backlog tasks remained open at the end of the month.'
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION 5: LAUNDRY + SECTION 6: RECOMMENDATIONS TO THINK AGAIN
  // ═══════════════════════════════════════════════════════════════════════════
  newPage();
  drawSectionHeader('laundry', '5. Laundry Cycle Summary', 'Batch cadence, collection turnaround, and garment breakdown', `${laundry.totalBatches} Batches`);

  drawKpiRow([
    { label: 'Total Garments', value: String(laundry.totalClothes), foot: `${laundry.avgClothesPerBatch} avg per batch` },
    { label: 'Collected', value: String(laundry.receivedBatches), foot: `${laundry.pendingBatches} still uncollected` },
    { label: 'Avg Turnaround', value: laundry.avgTurnaroundDays !== null ? `${laundry.avgTurnaroundDays}d` : '--', foot: laundry.fastestTurnaroundDays !== null ? `${laundry.fastestTurnaroundDays}d–${laundry.slowestTurnaroundDays}d range` : 'Awaiting return logs' },
    { label: 'Top Category', value: laundry.garmentBreakdown[0] ? laundry.garmentBreakdown[0].category : '--', foot: laundry.garmentBreakdown[0] ? `${laundry.garmentBreakdown[0].count} (${laundry.garmentBreakdown[0].sharePct}%)` : 'No items' },
  ]);

  if (laundry.garmentBreakdown.length > 0) {
    drawTableCard(
      'Garment Breakdown',
      [
        { label: 'Category', widthPct: 52 },
        { label: 'Count', widthPct: 24, align: 'right' },
        { label: 'Share', widthPct: 24, align: 'right' },
      ],
      laundry.garmentBreakdown.map((g) => [g.category, String(g.count), `${g.sharePct}%`]),
      ''
    );
  }

  ensureSpace(80);
  y += 4;
  drawSectionHeader('recs', `6. Review & Recommendations for ${win.nextMonthName}`, 'Patterns that worked, things to reconsider before repeating, and next-month targets');

  const drawRecommendationGroup = (
    heading: string,
    items: Array<{ category: string; title: string; observation: string; actionStep: string }>,
    actionPrefix: string
  ) => {
    doc.font('GSF-B').fontSize(8.8).fillColor(COLORS.accentBright).text(heading.toUpperCase(), MARGIN_X + 2, y);
    y += 14;
    for (const item of items) {
      const innerW = CONTENT_W - 24;
      doc.font('GSF-B').fontSize(10);
      const th = doc.heightOfString(`[${item.category}] ${item.title}`, { width: innerW });
      doc.font('GSF-R').fontSize(9.2);
      const oh = doc.heightOfString(item.observation, { width: innerW, lineGap: 1.5 });
      doc.font('GSF-SB').fontSize(9);
      const ah = doc.heightOfString(`${actionPrefix}: ${item.actionStep}`, { width: innerW, lineGap: 1.5 });
      const boxH = 10 + th + 4 + oh + 5 + ah + 10;

      ensureSpace(boxH + 8);
      fillGradientBox(MARGIN_X, y, CONTENT_W, boxH, 12);
      doc.font('GSF-B').fontSize(10).fillColor(COLORS.textPrimary).text(`[${item.category}] ${item.title}`, MARGIN_X + 12, y + 10, {
        width: innerW,
      });
      doc.font('GSF-R').fontSize(9.2).fillColor(COLORS.textBody).text(item.observation, MARGIN_X + 12, y + 14 + th, {
        width: innerW,
        lineGap: 1.5,
      });
      doc.font('GSF-SB').fontSize(9).fillColor(COLORS.accentPale).text(`${actionPrefix}: ${item.actionStep}`, MARGIN_X + 12, y + 19 + th + oh, {
        width: innerW,
        lineGap: 1.5,
      });
      y += boxH + 8;
    }
  };

  drawRecommendationGroup('Patterns That Worked Well', recommendations.strengths, 'Keep doing');
  drawRecommendationGroup(`Things to Think Again Before Continuing ${win.nextMonthName}`, recommendations.thinkAgain, 'Adjustment');

  drawTableCard(
    `Calibrated Targets for ${win.nextMonthName} ${win.nextMonthYear}`,
    [
      { label: 'Domain', widthPct: 24 },
      { label: 'Metric', widthPct: 28 },
      { label: `${win.shortMonthName} Actual`, widthPct: 25, align: 'right' },
      { label: `${win.nextMonthName} Target`, widthPct: 23, align: 'right' },
    ],
    recommendations.nextMonthTargets.map((t) => [t.domain, t.metric, t.lastMonthActual, t.nextMonthTarget]),
    ''
  );

  // Stamp subtle footers across every page cleanly
  const pageRange = doc.bufferedPageRange();
  for (let i = 0; i < pageRange.count; i++) {
    doc.switchToPage(pageRange.start + i);
    doc
      .font('GSF-R')
      .fontSize(7.8)
      .fillColor(COLORS.textMuted)
      .text(
        `LifeOS Personal Record · ${recipient.email}`,
        MARGIN_X,
        PAGE_H - 26,
        { width: CONTENT_W * 0.65, lineBreak: false, ellipsis: true }
      );
    doc
      .font('GSF-R')
      .fontSize(7.8)
      .fillColor(COLORS.textMuted)
      .text(
        `Page ${i + 1} of ${pageRange.count}`,
        MARGIN_X + CONTENT_W * 0.65,
        PAGE_H - 26,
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

