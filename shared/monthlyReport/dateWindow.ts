import type { MonthWindow } from './types.ts';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function getZonedYmdParts(
  date: Date = new Date(),
  timeZone: string = 'Asia/Kolkata'
): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type === 'year' || p.type === 'month' || p.type === 'day') {
        map[p.type] = Number(p.value);
      }
    }
    if (map.year && map.month && map.day) {
      return { year: map.year, month: map.month, day: map.day };
    }
  } catch {
    // Fallback to IST fixed offset (+05:30)
  }
  const istMs = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
  };
}

/**
 * Builds the exact MonthWindow for a target `YYYY-MM` key.
 */
export function buildMonthWindowFromKey(monthKey: string): MonthWindow {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) {
    throw new Error(`Invalid monthKey "${monthKey}". Expected YYYY-MM.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error(`Invalid month number "${month}" in monthKey "${monthKey}".`);
  }

  const totalDays = daysInMonth(year, month);
  const startDate = `${year}-${pad2(month)}-01`;
  const endDate = `${year}-${pad2(month)}-${pad2(totalDays)}`;

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevDays = daysInMonth(prevYear, prevMonth);
  const prevMonthKey = `${prevYear}-${pad2(prevMonth)}`;
  const prevStartDate = `${prevYear}-${pad2(prevMonth)}-01`;
  const prevEndDate = `${prevYear}-${pad2(prevMonth)}-${pad2(prevDays)}`;

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextMonthYear = month === 12 ? year + 1 : year;

  const allDates: string[] = [];
  for (let d = 1; d <= totalDays; d++) {
    allDates.push(`${year}-${pad2(month)}-${pad2(d)}`);
  }

  return {
    monthKey: `${year}-${pad2(month)}`,
    monthName: MONTH_NAMES[month - 1],
    shortMonthName: SHORT_MONTH_NAMES[month - 1],
    year,
    nextMonthName: MONTH_NAMES[nextMonth - 1],
    nextMonthYear,
    startDate,
    endDate,
    totalDays,
    prevMonthKey,
    prevStartDate,
    prevEndDate,
    allDates,
  };
}

/**
 * Resolves the completed previous calendar month relative to `referenceDate` in `timeZone`.
 * For example: any time on 2026-12-01..2026-12-31 returns '2026-11'.
 */
export function getPreviousCompletedMonthWindow(
  referenceDate: Date = new Date(),
  timeZone: string = 'Asia/Kolkata'
): MonthWindow {
  const { year, month } = getZonedYmdParts(referenceDate, timeZone);
  const targetMonth = month === 1 ? 12 : month - 1;
  const targetYear = month === 1 ? year - 1 : year;
  return buildMonthWindowFromKey(`${targetYear}-${pad2(targetMonth)}`);
}

/** Parses 'YYYY-MM-DD' safely into UTC day index without local DST drift. */
export function parseYmdToUtcDayNumber(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || '').trim());
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.floor(ms / 86_400_000);
}

/** Returns 0 (Sun) .. 6 (Sat) for a 'YYYY-MM-DD' string. */
export function getDayOfWeekFromYmd(ymd: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || '').trim());
  if (!m) return 0;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
}

export function sanitizeFilenameSegment(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'LifeOS User';
}

export function buildPdfAttachmentFilename(displayName: string, monthName: string): string {
  const safeUser = sanitizeFilenameSegment(displayName);
  const safeMonth = sanitizeFilenameSegment(monthName);
  return `${safeUser} (${safeMonth} analytics).pdf`;
}
