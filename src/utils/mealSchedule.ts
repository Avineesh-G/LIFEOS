import { format } from 'date-fns';
import type { MonthlyMenu } from '../data/messMenu';
import type { MealSlot } from '../types';

export interface MealWindowSpec {
  slot: MealSlot;
  label: string;
  shortLabel: string;
  timeLabel: string;
  startMin: number; // minutes from 00:00 (0..1439)
  endMin: number;   // may exceed 1440 for cross-midnight windows (e.g., 1470 = 00:30 AM)
  estBudget: number;
  color: string;
  textColor: string;
}

/**
 * Exact Campus Mess & Night Canteen Serving Schedule
 * Breakfast:     7:30 AM – 9:10 AM
 * Lunch:        12:30 PM – 2:00 PM
 * Snacks:        4:00 PM – 6:00 PM
 * Dinner:        7:15 PM – 9:00 PM
 * Night Canteen: 10:30 PM – 12:30 AM
 */
export const MEAL_SCHEDULE: MealWindowSpec[] = [
  {
    slot: 'breakfast',
    label: 'Breakfast',
    shortLabel: 'BRK',
    timeLabel: '7:30–9:10 AM',
    startMin: 7 * 60 + 30,
    endMin: 9 * 60 + 10,
    estBudget: 500,
    color: '#4ADE80',
    textColor: '#4ADE80',
  },
  {
    slot: 'lunch',
    label: 'Lunch',
    shortLabel: 'LUNCH',
    timeLabel: '12:30–2:00 PM',
    startMin: 12 * 60 + 30,
    endMin: 14 * 60,
    estBudget: 750,
    color: '#34D399',
    textColor: '#6EE7B7',
  },
  {
    slot: 'snacks',
    label: 'Snacks',
    shortLabel: 'SNACK',
    timeLabel: '4:00–6:00 PM',
    startMin: 16 * 60,
    endMin: 18 * 60,
    estBudget: 250,
    color: '#FACC15',
    textColor: '#FDE047',
  },
  {
    slot: 'dinner',
    label: 'Dinner',
    shortLabel: 'DINNER',
    timeLabel: '7:15–9:00 PM',
    startMin: 19 * 60 + 15,
    endMin: 21 * 60,
    estBudget: 700,
    color: '#38BDF8',
    textColor: '#7DD3FC',
  },
  {
    slot: 'nightCanteen',
    label: 'Night Canteen',
    shortLabel: 'NIGHT',
    timeLabel: '10:30 PM–12:30 AM',
    startMin: 22 * 60 + 30,
    endMin: 24 * 60 + 30,
    estBudget: 300,
    color: '#A78BFA',
    textColor: '#C4B5FD',
  },
];

export type SlotServingState = 'serving' | 'upcoming' | 'ended';

export interface SlotWindowStatus {
  slot: MealSlot;
  state: SlotServingState;
  badgeText: string;
  countdownMin: number;
}

function formatDurationShort(mins: number): string {
  const safe = Math.max(1, Math.round(mins));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Computes live status (`serving`, `upcoming`, `ended`) for a single meal slot at `now`. */
export function getSlotWindowStatus(spec: MealWindowSpec, now: Date = new Date()): SlotWindowStatus {
  const curMin = now.getHours() * 60 + now.getMinutes();

  // Handle cross-midnight windows cleanly (e.g. 22:30 -> 00:30)
  if (spec.endMin > 1440) {
    const spillEnd = spec.endMin - 1440;
    if (curMin >= spec.startMin) {
      const rem = spec.endMin - curMin;
      return { slot: spec.slot, state: 'serving', badgeText: `Serving · ${formatDurationShort(rem)} left`, countdownMin: rem };
    }
    if (curMin < spillEnd) {
      const rem = spillEnd - curMin;
      return { slot: spec.slot, state: 'serving', badgeText: `Serving · ${formatDurationShort(rem)} left`, countdownMin: rem };
    }
    const until = spec.startMin - curMin;
    return { slot: spec.slot, state: 'upcoming', badgeText: `Opens in ${formatDurationShort(until)}`, countdownMin: until };
  }

  if (curMin >= spec.startMin && curMin < spec.endMin) {
    const rem = spec.endMin - curMin;
    return { slot: spec.slot, state: 'serving', badgeText: `Serving · ${formatDurationShort(rem)} left`, countdownMin: rem };
  }
  if (curMin < spec.startMin) {
    const until = spec.startMin - curMin;
    return { slot: spec.slot, state: 'upcoming', badgeText: `Opens in ${formatDurationShort(until)}`, countdownMin: until };
  }
  return { slot: spec.slot, state: 'ended', badgeText: 'Served earlier', countdownMin: 0 };
}

/**
 * Returns live status map across all 5 slots plus which slot is currently live or next up.
 */
export function getAllSlotWindowStatuses(now: Date = new Date()): {
  bySlot: Record<MealSlot, SlotWindowStatus>;
  liveSlot: MealSlot | null;
  nextUpcomingSlot: MealSlot | null;
  focusSlot: MealSlot;
} {
  const curMin = now.getHours() * 60 + now.getMinutes();
  const bySlot = {} as Record<MealSlot, SlotWindowStatus>;
  let liveSlot: MealSlot | null = null;
  let nextUpcomingSlot: MealSlot | null = null;
  let smallestUpcomingMin = Infinity;

  // Before 3:00 AM treat late-night spill only for Night Canteen; Breakfast is next up
  for (const spec of MEAL_SCHEDULE) {
    const status = getSlotWindowStatus(spec, now);
    bySlot[spec.slot] = status;
    if (status.state === 'serving') {
      liveSlot = spec.slot;
    } else if (status.state === 'upcoming' && status.countdownMin < smallestUpcomingMin) {
      // Avoid prioritizing Night Canteen at 5 AM over Breakfast (breakfast starts at 450, NC starts at 1350)
      smallestUpcomingMin = status.countdownMin;
      nextUpcomingSlot = spec.slot;
    }
  }

  if (!liveSlot && !nextUpcomingSlot && curMin >= 21 * 60) {
    nextUpcomingSlot = 'breakfast';
  }

  const focusSlot: MealSlot = liveSlot || nextUpcomingSlot || 'breakfast';
  return { bySlot, liveSlot, nextUpcomingSlot, focusSlot };
}

/**
 * Smart priority sort:
 *   1. Active/Serving slot now
 *   2. Next upcoming slot(s) in chronological order
 *   3. Past/ended slots in chronological order below
 */
export function getSmartOrderedSlots(now: Date = new Date()): MealWindowSpec[] {
  const { bySlot, focusSlot } = getAllSlotWindowStatuses(now);
  const rank = (slot: MealSlot): number => {
    if (slot === focusSlot) return 0;
    const st = bySlot[slot].state;
    if (st === 'serving') return 0;
    if (st === 'upcoming') return 1;
    return 2;
  };
  return [...MEAL_SCHEDULE].sort((a, b) => {
    const diff = rank(a.slot) - rank(b.slot);
    if (diff !== 0) return diff;
    return a.startMin - b.startMin;
  });
}

/**
 * Accurate calendar + weekday menu resolver.
 * 1. Matches exact dayOfMonth ONLY if weekday matches `targetDate` (prevents Monday/Tuesday mismatches).
 * 2. Otherwise matches all entries in `monthlyMenu` with the exact same `dayName` (`Sunday`..`Saturday`),
 *    cycling by week-of-month so Days 20–31 and future months always show true weekday menus!
 */
export function resolveMenuForDate(
  targetDate: Date,
  monthlyMenu: MonthlyMenu[]
): MonthlyMenu | undefined {
  if (!monthlyMenu || monthlyMenu.length === 0) return undefined;

  const dayOfMonth = targetDate.getDate();
  const weekday = format(targetDate, 'EEEE').toLowerCase();

  const exactMatch = monthlyMenu.find(
    (entry) => entry.date === dayOfMonth && entry.dayName.toLowerCase() === weekday
  );
  if (exactMatch) return exactMatch;

  const weekdayMatches = monthlyMenu.filter((entry) => entry.dayName.toLowerCase() === weekday);
  if (weekdayMatches.length > 0) {
    const weekIdx = Math.floor((dayOfMonth - 1) / 7) % weekdayMatches.length;
    return weekdayMatches[weekIdx];
  }

  return monthlyMenu.find((entry) => entry.date === dayOfMonth) || monthlyMenu[0];
}

