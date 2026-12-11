import { format, subDays } from 'date-fns';
import type { AppData } from '../types';
import { resolveCurrency, type CurrencyCode } from './currency.ts';

export type BurnoutLevel = 'balanced' | 'elevated' | 'recovery_needed';

export interface WeeklyMetricSummary {
  focusMinutes: number;
  prevFocusMinutes: number;
  focusDeltaPct: number;
  focusSessionsCount: number;
  distractionsCount: number;
  tasksCompleted: number;
  prevTasksCompleted: number;
  pendingOverdueTasks: number;
  gymSessionsCount: number;
  prevGymSessionsCount: number;
  nutritionLoggedDays: number;
  avgDailyCalories: number;
  spendTotal: number;
  prevSpendTotal: number;
  spendDeltaPct: number;
  topSpendCategory: string | null;
  avgEnergy: number | null;
  avgMood: number | null;
}

export interface WeeklyReviewRecommendation {
  label: string;
  route: string;
  tone: 'accent' | 'warning' | 'danger' | 'success';
}

export interface WeeklyReviewSummary {
  windowLabel: string;
  currency: CurrencyCode;
  metrics: WeeklyMetricSummary;
  burnoutScore: number; // 0 (low strain) .. 100 (high burnout strain)
  burnoutLevel: BurnoutLevel;
  burnoutHeadline: string;
  burnoutDrivers: string[];
  recommendations: WeeklyReviewRecommendation[];
}

function pctDelta(cur: number, prev: number): number {
  if (prev <= 0) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

/**
 * Pure single-pass O(N) synthesis over the trailing 14-day window (current 7d vs previous 7d).
 * Uses lexicographical yyyy-MM-dd bounds to avoid allocating Date objects inside array scans.
 */
export function computeWeeklyReviewSummary(
  data: Pick<
    AppData,
    | 'studySessions'
    | 'tasks'
    | 'workoutLogs'
    | 'nutritionLogs'
    | 'expenses'
    | 'journalEntries'
    | 'reviews'
    | 'settings'
    | 'profile'
  >,
  referenceDate: Date = new Date()
): WeeklyReviewSummary {
  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  const curStartStr = format(subDays(referenceDate, 6), 'yyyy-MM-dd');
  const prevStartStr = format(subDays(referenceDate, 13), 'yyyy-MM-dd');
  const prevEndStr = format(subDays(referenceDate, 7), 'yyyy-MM-dd');
  const windowLabel = `${format(subDays(referenceDate, 6), 'd MMM')} – ${format(referenceDate, 'd MMM')}`;

  // 1. Focus & Study Sessions
  let focusMinutes = 0;
  let prevFocusMinutes = 0;
  let focusSessionsCount = 0;
  let distractionsCount = 0;
  for (const s of data.studySessions || []) {
    const d = s.date || '';
    if (d >= curStartStr && d <= todayStr) {
      focusMinutes += Number(s.duration) || 0;
      focusSessionsCount += 1;
      distractionsCount += Number(s.distractionsLogged) || 0;
    } else if (d >= prevStartStr && d <= prevEndStr) {
      prevFocusMinutes += Number(s.duration) || 0;
    }
  }

  // 2. Tasks Completed & Overdue Backlog
  let tasksCompleted = 0;
  let prevTasksCompleted = 0;
  let pendingOverdueTasks = 0;
  for (const t of data.tasks || []) {
    if (t.completed) {
      const doneDay = (t.completedAt ? t.completedAt.slice(0, 10) : t.date) || '';
      if (doneDay >= curStartStr && doneDay <= todayStr) tasksCompleted += 1;
      else if (doneDay >= prevStartStr && doneDay <= prevEndStr) prevTasksCompleted += 1;
    } else {
      const due = t.dueDate || t.date;
      if (due && due < todayStr) {
        pendingOverdueTasks += 1;
      }
    }
  }

  // 3. Gym Consistency
  const curGymDates = new Set<string>();
  const prevGymDates = new Set<string>();
  for (const w of data.workoutLogs || []) {
    const d = w.date || '';
    if (d >= curStartStr && d <= todayStr) curGymDates.add(d);
    else if (d >= prevStartStr && d <= prevEndStr) prevGymDates.add(d);
  }
  const gymSessionsCount = curGymDates.size;
  const prevGymSessionsCount = prevGymDates.size;

  // 4. Nutrition Adherence
  let nutritionLoggedDays = 0;
  let nutritionCalsSum = 0;
  for (const n of data.nutritionLogs || []) {
    const d = n.date || '';
    if (d >= curStartStr && d <= todayStr && (Number(n.dailyTotal) || 0) > 0) {
      nutritionLoggedDays += 1;
      nutritionCalsSum += Number(n.dailyTotal) || 0;
    }
  }
  const avgDailyCalories = nutritionLoggedDays > 0 ? Math.round(nutritionCalsSum / nutritionLoggedDays) : 0;

  // 5. Spending & Category Spike
  let spendTotal = 0;
  let prevSpendTotal = 0;
  const spendByCat: Record<string, number> = {};
  for (const e of data.expenses || []) {
    const d = e.date || '';
    const amt = Number(e.amount) || 0;
    if (d >= curStartStr && d <= todayStr) {
      spendTotal += amt;
      spendByCat[e.category || 'Other'] = (spendByCat[e.category || 'Other'] || 0) + amt;
    } else if (d >= prevStartStr && d <= prevEndStr) {
      prevSpendTotal += amt;
    }
  }
  let topSpendCategory: string | null = null;
  let topCatVal = 0;
  for (const [cat, val] of Object.entries(spendByCat)) {
    if (val > topCatVal) {
      topCatVal = val;
      topSpendCategory = cat;
    }
  }

  // 6. Journal Energy & Mood
  let energySum = 0;
  let energyCnt = 0;
  let moodSum = 0;
  let moodCnt = 0;
  for (const j of data.journalEntries || []) {
    const d = j.date || '';
    if (d >= curStartStr && d <= todayStr) {
      if (typeof j.morningEnergy === 'number') {
        energySum += j.morningEnergy;
        energyCnt += 1;
      }
      if (typeof j.nightMood === 'number') {
        moodSum += j.nightMood;
        moodCnt += 1;
      }
    }
  }
  if (moodCnt === 0) {
    for (const r of data.reviews || []) {
      const d = r.date || '';
      if (d >= curStartStr && d <= todayStr && typeof r.mood === 'number') {
        moodSum += r.mood;
        moodCnt += 1;
      }
    }
  }
  const avgEnergy = energyCnt > 0 ? Math.round((energySum / energyCnt) * 10) / 10 : null;
  const avgMood = moodCnt > 0 ? Math.round((moodSum / moodCnt) * 10) / 10 : null;

  const focusDeltaPct = pctDelta(focusMinutes, prevFocusMinutes);
  const spendDeltaPct = pctDelta(spendTotal, prevSpendTotal);

  // ── Transparent Burnout & Balance Radar Scoring ───────────────────────────
  let burnoutScore = 18; // healthy baseline
  const burnoutDrivers: string[] = [];

  if (focusMinutes >= 900) {
    burnoutScore += 22;
    burnoutDrivers.push(`Heavy deep-work week (${Math.round(focusMinutes / 60)}h+ logged)`);
  } else if (focusDeltaPct >= 45 && focusMinutes >= 300) {
    burnoutScore += 14;
    burnoutDrivers.push(`Focus load jumped +${focusDeltaPct}% vs last week`);
  }

  if (pendingOverdueTasks >= 5) {
    burnoutScore += 20;
    burnoutDrivers.push(`${pendingOverdueTasks} overdue tasks piling up`);
  } else if (pendingOverdueTasks >= 2) {
    burnoutScore += 8;
  }

  if (gymSessionsCount >= 6) {
    burnoutScore += 14;
    burnoutDrivers.push(`${gymSessionsCount}/7 gym days — schedule a rest day`);
  } else if (gymSessionsCount === 0 && focusMinutes >= 240) {
    burnoutScore += 10;
    burnoutDrivers.push('Zero movement logged alongside study load');
  }

  if (avgEnergy !== null && avgEnergy <= 2.6) {
    burnoutScore += 22;
    burnoutDrivers.push(`Low morning energy (${avgEnergy}/5 avg)`);
  }
  if (avgMood !== null && avgMood <= 2.6) {
    burnoutScore += 18;
    burnoutDrivers.push(`Low evening mood trend (${avgMood}/5 avg)`);
  }

  if (distractionsCount >= 8) {
    burnoutScore += 10;
    burnoutDrivers.push(`${distractionsCount} distractions noted during focus`);
  }

  if (spendDeltaPct >= 40 && spendTotal > 0) {
    burnoutScore += 8;
    burnoutDrivers.push(`Spending rose +${spendDeltaPct}%${topSpendCategory ? ` (${topSpendCategory})` : ''}`);
  }

  burnoutScore = Math.max(5, Math.min(98, burnoutScore));

  let burnoutLevel: BurnoutLevel = 'balanced';
  let burnoutHeadline = 'Balanced pace & steady recovery';
  if (burnoutScore >= 65) {
    burnoutLevel = 'recovery_needed';
    burnoutHeadline = 'High strain — prioritize recovery';
  } else if (burnoutScore >= 40) {
    burnoutLevel = 'elevated';
    burnoutHeadline = 'Elevated load — watch your margins';
  }

  if (burnoutDrivers.length === 0) {
    burnoutDrivers.push(
      focusMinutes > 0 || gymSessionsCount > 0 || tasksCompleted > 0
        ? 'Sustainable balance across focus, movement, and tasks.'
        : 'Log focus, tasks, or workouts this week to calibrate insights.'
    );
  }

  // Actionable cross-module recommendations (max 3)
  const recommendations: WeeklyReviewRecommendation[] = [];
  if (pendingOverdueTasks >= 2) {
    recommendations.push({
      label: `Clear ${pendingOverdueTasks} overdue task${pendingOverdueTasks === 1 ? '' : 's'}`,
      route: '/tasks',
      tone: pendingOverdueTasks >= 5 ? 'danger' : 'warning',
    });
  }
  if (burnoutLevel !== 'balanced' || (avgEnergy !== null && avgEnergy <= 2.8)) {
    recommendations.push({
      label: 'Log a 2-min Journal wind-down',
      route: '/journal',
      tone: 'accent',
    });
  }
  if (gymSessionsCount === 0) {
    recommendations.push({
      label: 'Schedule a short Gym session',
      route: '/gym',
      tone: 'accent',
    });
  } else if (nutritionLoggedDays < 3) {
    recommendations.push({
      label: 'Track meals to support training',
      route: '/nutrition',
      tone: 'success',
    });
  }
  if (recommendations.length < 2) {
    recommendations.push({
      label: focusMinutes < 180 ? 'Start a 25m Focus block' : 'Review Focus history',
      route: '/focus',
      tone: 'accent',
    });
  }

  return {
    windowLabel,
    currency: resolveCurrency(data.settings),
    metrics: {
      focusMinutes,
      prevFocusMinutes,
      focusDeltaPct,
      focusSessionsCount,
      distractionsCount,
      tasksCompleted,
      prevTasksCompleted,
      pendingOverdueTasks,
      gymSessionsCount,
      prevGymSessionsCount,
      nutritionLoggedDays,
      avgDailyCalories,
      spendTotal,
      prevSpendTotal,
      spendDeltaPct,
      topSpendCategory,
      avgEnergy,
      avgMood,
    },
    burnoutScore,
    burnoutLevel,
    burnoutHeadline,
    burnoutDrivers: burnoutDrivers.slice(0, 3),
    recommendations: recommendations.slice(0, 3),
  };
}

