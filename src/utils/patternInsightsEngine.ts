import { format, getDaysInMonth, subDays } from 'date-fns';
import type { AppData, CurrencyCode } from '../types.ts';
import { formatMoney, resolveCurrency, resolveMonthlyBudget } from './currency.ts';

export interface PatternInsight {
  id: string;
  title: string;
  detail: string;
  tone: 'accent' | 'success' | 'warning';
  route: string;
}

const WINDOWS = [
  { key: 'morning', label: 'Morning (5–12 AM)', startHour: 5, endHour: 12 },
  { key: 'afternoon', label: 'Afternoon (12–5 PM)', startHour: 12, endHour: 17 },
  { key: 'evening', label: 'Evening (5–9 PM)', startHour: 17, endHour: 21 },
  { key: 'night', label: 'Night (9 PM–5 AM)', startHour: 21, endHour: 29 },
] as const;

/**
 * Pure offline pattern insights engine over trailing logs.
 * Sample-gated to suppress noisy stats when data volume is low.
 */
export function computePersonalPatternInsights(
  data: Pick<AppData, 'studySessions' | 'expenses' | 'workoutLogs' | 'journalEntries' | 'settings'>,
  referenceDate: Date = new Date()
): PatternInsight[] {
  const insights: PatternInsight[] = [];
  const currency: CurrencyCode = resolveCurrency(data.settings);
  const monthlyBudget = resolveMonthlyBudget(data.settings);

  // 1. Peak Focus Window (requires >= 6 sessions with parseable startTime)
  const sessions = (data.studySessions || []).slice(-120);
  const windowStats = WINDOWS.map((w) => ({ ...w, count: 0, effectiveSum: 0 }));
  let validTimedSessions = 0;

  for (const s of sessions) {
    if (!s.startTime || typeof s.startTime !== 'string') continue;
    const hrMatch = /^(\d{1,2}):/.exec(s.startTime.trim());
    if (!hrMatch) continue;
    const hrRaw = Number(hrMatch[1]);
    if (!Number.isFinite(hrRaw) || hrRaw < 0 || hrRaw > 23) continue;
    const adjHr = hrRaw < 5 ? hrRaw + 24 : hrRaw;

    const bucket = windowStats.find((w) => adjHr >= w.startHour && adjHr < w.endHour);
    if (!bucket) continue;

    const dur = Math.max(0, Number(s.duration) || 0);
    const dist = Math.max(0, Number(s.distractionsLogged) || 0);
    bucket.count += 1;
    bucket.effectiveSum += dur / (1 + 0.2 * dist);
    validTimedSessions += 1;
  }

  if (validTimedSessions >= 6) {
    const populated = windowStats
      .filter((b) => b.count >= 2)
      .map((b) => ({ ...b, avgEff: b.effectiveSum / b.count }))
      .sort((a, b) => b.avgEff - a.avgEff);

    if (populated.length >= 2) {
      const top = populated[0];
      const runnerUp = populated[populated.length - 1];
      if (runnerUp.avgEff > 0 && top.avgEff >= runnerUp.avgEff * 1.2) {
        const multiplier = (top.avgEff / runnerUp.avgEff).toFixed(1);
        insights.push({
          id: 'peak-focus-window',
          title: `Peak Focus: ${top.label}`,
          detail: `${multiplier}× higher distraction-adjusted focus yield (${Math.round(top.avgEff)}m avg) vs ${runnerUp.label}.`,
          tone: 'accent',
          route: '/focus',
        });
      }
    }
  }

  // 2. Month-End Spending Pace Projection
  const monthPrefix = format(referenceDate, 'yyyy-MM');
  const dayOfMonth = referenceDate.getDate();
  const totalDaysInMonth = getDaysInMonth(referenceDate);
  const remainingDays = Math.max(0, totalDaysInMonth - dayOfMonth);

  if (dayOfMonth >= 5 && remainingDays > 0) {
    const weekAgoStr = format(subDays(referenceDate, 6), 'yyyy-MM-dd');
    const todayStr = format(referenceDate, 'yyyy-MM-dd');

    let monthTotal = 0;
    let rolling7Discretionary = 0;
    for (const e of data.expenses || []) {
      const d = e.date || '';
      const amt = Number(e.amount) || 0;
      if (d.startsWith(monthPrefix)) {
        monthTotal += amt;
      }
      const isFixed = e.billingType === 'fixed' || Boolean(e.recurringBillId);
      if (!isFixed && d >= weekAgoStr && d <= todayStr) {
        rolling7Discretionary += amt;
      }
    }

    if (monthTotal > 0 && rolling7Discretionary > 0) {
      const dailyRate = rolling7Discretionary / 7;
      const projectedTotal = Math.round(monthTotal + dailyRate * remainingDays);
      if (projectedTotal > monthlyBudget * 1.1) {
        insights.push({
          id: 'spend-pace-warning',
          title: `Spending Pace: ~${formatMoney(projectedTotal, currency)}`,
          detail: `Rolling 7d burn (${formatMoney(Math.round(dailyRate), currency)}/day) projects above your ${formatMoney(monthlyBudget, currency)} budget.`,
          tone: 'warning',
          route: '/spending',
        });
      }
    }
  }

  // 3. Movement -> Next-Day Morning Energy Correlation
  const journal = data.journalEntries || [];
  const workoutDates = new Set((data.workoutLogs || []).map((w) => w.date));
  if (workoutDates.size >= 3 && journal.length >= 6) {
    let activeDaySum = 0;
    let activeCount = 0;
    let restDaySum = 0;
    let restCount = 0;

    for (const j of journal) {
      if (typeof j.morningEnergy !== 'number' || !j.date) continue;
      // Check day before journal entry
      const parts = j.date.split('-').map(Number);
      if (parts.length !== 3) continue;
      const prevDate = format(subDays(new Date(parts[0], parts[1] - 1, parts[2]), 1), 'yyyy-MM-dd');
      if (workoutDates.has(prevDate)) {
        activeDaySum += j.morningEnergy;
        activeCount += 1;
      } else {
        restDaySum += j.morningEnergy;
        restCount += 1;
      }
    }

    if (activeCount >= 3 && restCount >= 3) {
      const activeAvg = activeDaySum / activeCount;
      const restAvg = restDaySum / restCount;
      if (activeAvg >= restAvg + 0.4) {
        insights.push({
          id: 'workout-energy-lift',
          title: 'Training Lifts Morning Energy',
          detail: `Morning energy averages ${(activeAvg).toFixed(1)}/5 after workout days vs ${(restAvg).toFixed(1)}/5 on rest days.`,
          tone: 'success',
          route: '/gym',
        });
      }
    }
  }

  return insights.slice(0, 3);
}

