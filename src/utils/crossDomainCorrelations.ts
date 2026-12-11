import type {
  DailyFuelBoost,
  Expense,
  ShoppingItem,
  ShoppingList,
  TimetableBlock,
  WorkoutLog,
} from '../types';

export interface TimetableFreeGap {
  id: string;
  startTime: string;
  endTime: string;
  gapMinutes: number;
  recommendedFocusMinutes: number;
  nextSubject?: string;
}

function parseHhMmToMinutes(hhmm: string): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatMinutesToHhMm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Compute deterministic post-workout fuel recovery boost (+kcal and +g protein)
 * scaled by completed sets and training split intensity.
 */
export function computePostWorkoutFuelBoost(
  log: Pick<WorkoutLog, 'id' | 'date' | 'type' | 'exercises' | 'startTime' | 'endTime'>
): DailyFuelBoost {
  let completedSets = 0;
  let totalVolume = 0;
  for (const ex of log.exercises || []) {
    for (const s of ex.sets || []) {
      if (s.completed !== false) {
        completedSets += 1;
        totalVolume += (Number(s.reps) || 0) * Math.max(10, Number(s.weight) || 10);
      }
    }
  }

  const lowerType = (log.type || '').toLowerCase();
  const isHeavyCompound =
    lowerType.includes('leg') ||
    lowerType.includes('push') ||
    lowerType.includes('pull') ||
    lowerType.includes('full') ||
    lowerType.includes('upper');

  const baseCal = isHeavyCompound ? 170 : 120;
  const setCal = Math.min(180, completedSets * 12);
  const volumeBonus = Math.min(50, Math.round(totalVolume / 600));
  const extraCalories = Math.max(120, Math.min(380, Math.round((baseCal + setCal + volumeBonus) / 10) * 10));

  const extraProtein = Math.max(
    12,
    Math.min(35, Math.round((isHeavyCompound ? 18 : 14) + Math.min(14, completedSets * 0.8)))
  );

  return {
    date: log.date,
    extraCalories,
    extraProtein,
    workoutType: log.type || 'Workout',
    sourceWorkoutId: log.id,
  };
}

/**
 * Detect free study windows (>= minGapMinutes) between sorted timetable blocks
 * in a single O(N log N) pass over the day's classes.
 */
export function computeTimetableFreeGaps(
  blocks: readonly TimetableBlock[],
  options?: { minGapMinutes?: number; dayStartHour?: number; dayEndHour?: number }
): TimetableFreeGap[] {
  const minGap = options?.minGapMinutes ?? 20;
  const windowStart = (options?.dayStartHour ?? 8) * 60;
  const windowEnd = (options?.dayEndHour ?? 21) * 60;

  const parsed = blocks
    .map((b) => ({
      block: b,
      start: parseHhMmToMinutes(b.startTime),
      end: parseHhMmToMinutes(b.endTime),
    }))
    .filter((x): x is { block: TimetableBlock; start: number; end: number } => x.start !== null && x.end !== null && x.end > x.start)
    .sort((a, b) => a.start - b.start);

  if (parsed.length === 0) return [];

  const gaps: TimetableFreeGap[] = [];
  for (let i = 0; i < parsed.length - 1; i++) {
    const curEnd = Math.max(windowStart, parsed[i].end);
    const nextStart = Math.min(windowEnd, parsed[i + 1].start);
    const gapMinutes = nextStart - curEnd;
    if (gapMinutes >= minGap) {
      const rec =
        gapMinutes >= 90 ? 60 : gapMinutes >= 55 ? 50 : gapMinutes >= 30 ? 25 : Math.floor(gapMinutes / 5) * 5;
      gaps.push({
        id: `gap_${parsed[i].block.id}_${parsed[i + 1].block.id}`,
        startTime: formatMinutesToHhMm(curEnd),
        endTime: formatMinutesToHhMm(nextStart),
        gapMinutes,
        recommendedFocusMinutes: Math.max(15, rec),
        nextSubject: parsed[i + 1].block.subject,
      });
    }
  }
  return gaps;
}

/**
 * Build a consolidated Expense payload and stamped ShoppingItems for unlogged checked items.
 */
export function buildShoppingCheckoutExpense(
  list: ShoppingList,
  dateStr: string,
  overrideTotal?: number
): { expense: Expense; nextItems: ShoppingItem[]; loggedCount: number } | null {
  const unloggedChecked = list.items.filter((it) => it.checked && !it.loggedExpenseId);
  if (unloggedChecked.length === 0) return null;

  const itemizedSum = unloggedChecked.reduce(
    (sum, it) => sum + (typeof it.estimatedPrice === 'number' && it.estimatedPrice > 0 ? it.estimatedPrice : 0),
    0
  );
  const amount =
    typeof overrideTotal === 'number' && Number.isFinite(overrideTotal) && overrideTotal > 0
      ? Math.round(overrideTotal * 100) / 100
      : Math.round(itemizedSum * 100) / 100;

  if (amount <= 0) return null;

  const expId = `exp_shop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const previewNames = unloggedChecked
    .slice(0, 3)
    .map((it) => it.name)
    .join(', ');
  const suffix = unloggedChecked.length > 3 ? ` +${unloggedChecked.length - 3} more` : '';
  const listCatLower = (list.category || list.name || '').toLowerCase();
  const category =
    listCatLower.includes('grocer') || listCatLower.includes('food') || listCatLower.includes('snack')
      ? 'Food'
      : 'Shopping';

  const expense: Expense = {
    id: expId,
    amount,
    category,
    note: `${list.name}: ${previewNames}${suffix}`,
    date: dateStr,
  };

  const unloggedSet = new Set(unloggedChecked.map((it) => it.id));
  const nextItems = list.items.map((it) => (unloggedSet.has(it.id) ? { ...it, loggedExpenseId: expId } : it));

  return {
    expense,
    nextItems,
    loggedCount: unloggedChecked.length,
  };
}

