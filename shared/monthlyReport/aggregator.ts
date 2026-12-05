import type {
  AppData,
  LaundryBatch,
  MealSlot,
  MenuMonth,
  NutritionLog,
  Task,
  WorkoutLog,
  WorkoutPlan,
} from '../../src/types.ts';
import {
  buildPdfAttachmentFilename,
  getDayOfWeekFromYmd,
  parseYmdToUtcDayNumber,
  sanitizeFilenameSegment,
} from './dateWindow.ts';
import { generateMonthlyRecommendations } from './recommender.ts';
import type {
  DailyActivityPoint,
  DailyCaloriePoint,
  DietAnalytics,
  DietSlotStat,
  GarmentStat,
  GymAnalytics,
  GymExerciseProgress,
  GymSplitStat,
  GymWeeklyVolume,
  LaundryAnalytics,
  MonthWindow,
  MonthlyAnalyticsSummary,
  NutritionAnalytics,
  ReportRecipient,
  TasksAnalytics,
  TopFoodStat,
  WeekdayTaskStat,
  WeightTrajectory,
} from './types.ts';

const SLOT_ORDER: { slot: MealSlot; label: string }[] = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'snacks', label: 'Snacks' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'nightCanteen', label: 'Night Canteen' },
];

const JS_DAY_TO_SPLIT_NAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MON_FIRST_DAYS = [
  { dayIdx: 1, label: 'Mon' },
  { dayIdx: 2, label: 'Tue' },
  { dayIdx: 3, label: 'Wed' },
  { dayIdx: 4, label: 'Thu' },
  { dayIdx: 5, label: 'Fri' },
  { dayIdx: 6, label: 'Sat' },
  { dayIdx: 0, label: 'Sun' },
];

function isInRange(dateStr: string | undefined, startDate: string, endDate: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const key = dateStr.slice(0, 10);
  return key >= startDate && key <= endDate;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function roundInt(n: number): number {
  return Math.round(n);
}

function pct(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

function estimateBrzycki1Rm(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return round1(weight);
  const clampedReps = Math.min(reps, 30);
  return round1((weight * 36) / (37 - clampedReps));
}

function computeGymAnalytics(
  workoutLogs: WorkoutLog[],
  workoutPlans: WorkoutPlan[],
  window: MonthWindow
): GymAnalytics {
  const monthLogs = workoutLogs
    .filter((w) => isInRange(w?.date, window.startDate, window.endDate))
    .sort((a, b) => a.date.localeCompare(b.date));

  const prevMonthLogs = workoutLogs.filter((w) =>
    isInRange(w?.date, window.prevStartDate, window.prevEndDate)
  );

  // Determine expected training days by mapping each calendar date in window against 7-day plan
  const planByDay = new Map<string, WorkoutPlan>();
  for (const plan of workoutPlans || []) {
    if (plan?.day) {
      planByDay.set(plan.day.trim().slice(0, 3).toLowerCase(), plan);
    }
  }

  let expectedSessions = 0;
  const scheduledSplitCounts = new Map<string, number>();

  for (const dateStr of window.allDates) {
    const dowName = JS_DAY_TO_SPLIT_NAME[getDayOfWeekFromYmd(dateStr)].toLowerCase();
    const plan = planByDay.get(dowName);
    const splitType = (plan?.type || 'REST').trim().toUpperCase();
    if (splitType && splitType !== 'REST') {
      expectedSessions++;
      scheduledSplitCounts.set(splitType, (scheduledSplitCounts.get(splitType) || 0) + 1);
    }
  }

  const weekBuckets: GymWeeklyVolume[] = [1, 2, 3, 4, 5].map((w) => ({
    weekLabel: `W${w}`,
    sessions: 0,
    tonnageKg: 0,
    completedSets: 0,
  }));

  const completedSplitCounts = new Map<string, { count: number; tonnageKg: number }>();
  const exerciseMap = new Map<
    string,
    {
      sessions: number;
      completedSets: number;
      bestWeight: number;
      bestReps: number;
      best1Rm: number;
      firstSession1Rm: number | null;
      lastSession1Rm: number | null;
      totalVolume: number;
    }
  >();

  let totalCompletedSets = 0;
  let totalReps = 0;
  let totalTonnageKg = 0;
  let durationSumMin = 0;
  let durationCount = 0;

  for (const log of monthLogs) {
    const dayNum = Number(log.date.slice(8, 10)) || 1;
    const weekIdx = Math.min(4, Math.floor((dayNum - 1) / 7));
    weekBuckets[weekIdx].sessions++;

    if (
      typeof log.startTime === 'number' &&
      typeof log.endTime === 'number' &&
      log.endTime > log.startTime &&
      log.endTime - log.startTime <= 4 * 3600 * 1000
    ) {
      durationSumMin += (log.endTime - log.startTime) / 60_000;
      durationCount++;
    }

    let logTonnage = 0;
    const splitKey = (log.type || 'WORKOUT').trim().toUpperCase();

    for (const ex of log.exercises || []) {
      const exName = (ex?.name || 'Exercise').trim();
      if (!exName) continue;
      let exBest1RmInLog = 0;
      let exCompletedSetsInLog = 0;
      let exVolumeInLog = 0;

      const existing = exerciseMap.get(exName) || {
        sessions: 0,
        completedSets: 0,
        bestWeight: 0,
        bestReps: 0,
        best1Rm: 0,
        firstSession1Rm: null,
        lastSession1Rm: null,
        totalVolume: 0,
      };

      for (const s of ex.sets || []) {
        if (!s?.completed) continue;
        const reps = Math.max(0, Number(s.reps) || 0);
        const weight = Math.max(0, Number(s.weight) || 0);
        const vol = reps * weight;

        totalCompletedSets++;
        totalReps += reps;
        totalTonnageKg += vol;
        logTonnage += vol;

        weekBuckets[weekIdx].completedSets++;
        weekBuckets[weekIdx].tonnageKg += vol;

        exCompletedSetsInLog++;
        exVolumeInLog += vol;

        const oneRm = estimateBrzycki1Rm(weight, reps);
        if (oneRm > exBest1RmInLog) exBest1RmInLog = oneRm;
        if (oneRm > existing.best1Rm) existing.best1Rm = oneRm;
        if (
          weight > existing.bestWeight ||
          (weight === existing.bestWeight && reps > existing.bestReps)
        ) {
          existing.bestWeight = weight;
          existing.bestReps = reps;
        }
      }

      if (exCompletedSetsInLog > 0) {
        existing.sessions++;
        existing.completedSets += exCompletedSetsInLog;
        existing.totalVolume += exVolumeInLog;
        if (existing.firstSession1Rm === null && exBest1RmInLog > 0) {
          existing.firstSession1Rm = exBest1RmInLog;
        }
        if (exBest1RmInLog > 0) {
          existing.lastSession1Rm = exBest1RmInLog;
        }
        exerciseMap.set(exName, existing);
      }
    }

    weekBuckets[weekIdx].tonnageKg = roundInt(weekBuckets[weekIdx].tonnageKg);
    const prevSplit = completedSplitCounts.get(splitKey) || { count: 0, tonnageKg: 0 };
    completedSplitCounts.set(splitKey, {
      count: prevSplit.count + 1,
      tonnageKg: prevSplit.tonnageKg + logTonnage,
    });
  }

  let prevMonthTonnageKg = 0;
  for (const log of prevMonthLogs) {
    for (const ex of log.exercises || []) {
      for (const s of ex.sets || []) {
        if (s?.completed) {
          prevMonthTonnageKg += Math.max(0, Number(s.reps) || 0) * Math.max(0, Number(s.weight) || 0);
        }
      }
    }
  }

  const allSplitKeys = new Set<string>([
    ...scheduledSplitCounts.keys(),
    ...completedSplitCounts.keys(),
  ]);
  const splitBreakdown: GymSplitStat[] = Array.from(allSplitKeys)
    .map((splitType) => {
      const scheduledCount = scheduledSplitCounts.get(splitType) || 0;
      const done = completedSplitCounts.get(splitType) || { count: 0, tonnageKg: 0 };
      return {
        splitType,
        scheduledCount,
        completedCount: done.count,
        adherencePct: scheduledCount > 0 ? pct(done.count, scheduledCount) : done.count > 0 ? 100 : 0,
        tonnageKg: roundInt(done.tonnageKg),
      };
    })
    .sort((a, b) => b.completedCount - a.completedCount || b.tonnageKg - a.tonnageKg);

  const topExercises: GymExerciseProgress[] = Array.from(exerciseMap.entries())
    .map(([name, st]) => ({
      name,
      sessionsCount: st.sessions,
      completedSets: st.completedSets,
      bestWeightKg: round1(st.bestWeight),
      bestReps: st.bestReps,
      est1RmKg: round1(st.best1Rm),
      gain1RmKg:
        st.firstSession1Rm !== null && st.lastSession1Rm !== null
          ? round1(st.lastSession1Rm - st.firstSession1Rm)
          : 0,
      totalVolumeKg: roundInt(st.totalVolume),
    }))
    .sort((a, b) => b.totalVolumeKg - a.totalVolumeKg || b.sessionsCount - a.sessionsCount)
    .slice(0, 8);

  const trimmedWeeks =
    window.totalDays <= 28 ? weekBuckets.slice(0, 4) : weekBuckets;

  return {
    sessionsCompleted: monthLogs.length,
    expectedSessions,
    adherencePct: expectedSessions > 0 ? pct(monthLogs.length, expectedSessions) : 0,
    avgDurationMinutes: durationCount > 0 ? Math.round(durationSumMin / durationCount) : null,
    totalCompletedSets,
    totalReps,
    totalTonnageKg: roundInt(totalTonnageKg),
    prevMonthSessions: prevMonthLogs.length,
    prevMonthTonnageKg: roundInt(prevMonthTonnageKg),
    tonnageDeltaPct:
      prevMonthTonnageKg > 0
        ? Math.round(((totalTonnageKg - prevMonthTonnageKg) / prevMonthTonnageKg) * 100)
        : null,
    weeklyBreakdown: trimmedWeeks,
    splitBreakdown,
    topExercises,
  };
}

function buildMenuLookup(menuMonths: MenuMonth[]): Map<string, Set<string>> {
  // date -> Set of lowercase special mess item names
  const specialMap = new Map<string, Set<string>>();
  for (const mm of menuMonths || []) {
    for (const day of mm?.days || []) {
      const set = specialMap.get(day.date) || new Set<string>();
      for (const meal of day.meals || []) {
        for (const item of meal.items || []) {
          if (item.isSpecial && item.name) {
            set.add(item.name.trim().toLowerCase());
          }
        }
      }
      specialMap.set(day.date, set);
    }
  }
  return specialMap;
}

function computeNutritionAndDiet(
  nutritionLogs: NutritionLog[],
  appData: AppData,
  window: MonthWindow
): {
  nutrition: NutritionAnalytics;
  diet: DietAnalytics;
  loggedDateSet: Set<string>;
} {
  const calorieTarget = Math.max(1200, Number(appData.profile?.currentCalorieTarget) || 2200);
  const proteinTargetG = Math.max(40, Number(appData.profile?.dailyProteinTarget) || 120);
  const specialLookup = buildMenuLookup(appData.menuMonths || []);

  const logByDate = new Map<string, NutritionLog>();
  for (const log of nutritionLogs || []) {
    if (isInRange(log?.date, window.startDate, window.endDate)) {
      logByDate.set(log.date.slice(0, 10), log);
    }
  }

  const slotAcc = new Map<
    MealSlot,
    { loggedDays: number; skippedDays: number; totalCalWhenEaten: number; totalProteinWhenEaten: number }
  >();
  for (const s of SLOT_ORDER) {
    slotAcc.set(s.slot, {
      loggedDays: 0,
      skippedDays: 0,
      totalCalWhenEaten: 0,
      totalProteinWhenEaten: 0,
    });
  }

  const foodMap = new Map<
    string,
    { count: number; totalCalories: number; totalProteinG: number; portionSum: number; extraCount: number }
  >();

  let plannedItemsCount = 0;
  let extraItemsCount = 0;
  let plannedCalories = 0;
  let extraCalories = 0;
  let nightCanteenCalories = 0;
  let specialMessItemsSelected = 0;

  let savedDays = 0;
  let totalMonthlyCalories = 0;
  let totalProteinG = 0;
  let totalCarbsG = 0;
  let totalFatsG = 0;
  let withinTargetDays = 0;
  let proteinTargetHitDays = 0;
  let weekdayCalSum = 0;
  let weekdayProteinSum = 0;
  let weekdayCount = 0;
  let weekendCalSum = 0;
  let weekendProteinSum = 0;
  let weekendCount = 0;

  let highestCalorieDay: { date: string; calories: number } | null = null;
  let lowestCalorieDay: { date: string; calories: number } | null = null;

  const skippedBreakfastExtraCals: number[] = [];
  const eatenBreakfastExtraCals: number[] = [];
  const loggedDateSet = new Set<string>();

  const dailySeries: DailyCaloriePoint[] = [];

  for (let i = 0; i < window.allDates.length; i++) {
    const date = window.allDates[i];
    const log = logByDate.get(date);
    const dow = getDayOfWeekFromYmd(date);
    const isWeekend = dow === 0 || dow === 6;

    let dayCalories = 0;
    let dayProtein = 0;
    let dayCarbs = 0;
    let dayFats = 0;
    let dayHasAnyFoodOrSkip = false;
    let breakfastSkippedToday = false;
    let breakfastEatenToday = false;
    let extraCalsToday = 0;
    const specialSet = specialLookup.get(date);

    if (log) {
      if (log.isSaved) savedDays++;

      for (const meal of log.mealsEaten || []) {
        const items = Array.isArray(meal.items) ? meal.items : [];
        const sStat = slotAcc.get(meal.slot);

        if (meal.isSkipped) {
          dayHasAnyFoodOrSkip = true;
          if (sStat) sStat.skippedDays++;
          if (meal.slot === 'breakfast') breakfastSkippedToday = true;
          continue;
        }

        if (items.length > 0) {
          dayHasAnyFoodOrSkip = true;
          if (meal.slot === 'breakfast') breakfastEatenToday = true;

          let mealCalories = 0;
          let mealProtein = 0;

          for (const item of items) {
            const portion = Math.max(0.25, Number(item.portion) || 1);
            const cals = Math.max(0, Number(item.calories) || 0) * portion;
            const prot = Math.max(0, Number(item.protein) || 0) * portion;
            const carbs = Math.max(0, Number(item.carbs) || 0) * portion;
            const fats = Math.max(0, Number(item.fats) || 0) * portion;

            dayCalories += cals;
            dayProtein += prot;
            dayCarbs += carbs;
            dayFats += fats;
            mealCalories += cals;
            mealProtein += prot;

            if (item.isExtra) {
              extraItemsCount++;
              extraCalories += cals;
              extraCalsToday += cals;
            } else {
              plannedItemsCount++;
              plannedCalories += cals;
            }

            if (meal.slot === 'nightCanteen') {
              nightCanteenCalories += cals;
            }

            const cleanFoodName = (item.name || 'Food item').trim();
            if (specialSet && specialSet.has(cleanFoodName.toLowerCase())) {
              specialMessItemsSelected++;
            }

            const existingFood = foodMap.get(cleanFoodName) || {
              count: 0,
              totalCalories: 0,
              totalProteinG: 0,
              portionSum: 0,
              extraCount: 0,
            };
            existingFood.count++;
            existingFood.totalCalories += cals;
            existingFood.totalProteinG += prot;
            existingFood.portionSum += portion;
            if (item.isExtra) existingFood.extraCount++;
            foodMap.set(cleanFoodName, existingFood);
          }

          if (sStat) {
            sStat.loggedDays++;
            sStat.totalCalWhenEaten += mealCalories;
            sStat.totalProteinWhenEaten += mealProtein;
          }
        }
      }

      if (dayCalories === 0 && Number(log.dailyTotal) > 0) {
        dayCalories = Number(log.dailyTotal);
        dayHasAnyFoodOrSkip = true;
      }
    }

    const hasCalorieLog = dayCalories > 0;
    if (dayHasAnyFoodOrSkip) {
      loggedDateSet.add(date);
    }

    if (hasCalorieLog) {
      const roundedDayCal = roundInt(dayCalories);
      totalMonthlyCalories += roundedDayCal;
      totalProteinG += dayProtein;
      totalCarbsG += dayCarbs;
      totalFatsG += dayFats;

      if (Math.abs(roundedDayCal - calorieTarget) <= calorieTarget * 0.1) {
        withinTargetDays++;
      }
      if (dayProtein >= proteinTargetG) {
        proteinTargetHitDays++;
      }
      if (!highestCalorieDay || roundedDayCal > highestCalorieDay.calories) {
        highestCalorieDay = { date, calories: roundedDayCal };
      }
      if (!lowestCalorieDay || roundedDayCal < lowestCalorieDay.calories) {
        lowestCalorieDay = { date, calories: roundedDayCal };
      }

      if (isWeekend) {
        weekendCalSum += roundedDayCal;
        weekendProteinSum += dayProtein;
        weekendCount++;
      } else {
        weekdayCalSum += roundedDayCal;
        weekdayProteinSum += dayProtein;
        weekdayCount++;
      }

      if (breakfastSkippedToday) skippedBreakfastExtraCals.push(extraCalsToday);
      if (breakfastEatenToday) eatenBreakfastExtraCals.push(extraCalsToday);
    }

    dailySeries.push({
      date,
      dayOfMonth: i + 1,
      calories: roundInt(dayCalories),
      proteinG: roundInt(dayProtein),
      carbsG: roundInt(dayCarbs),
      fatsG: roundInt(dayFats),
      target: calorieTarget,
      hasLog: hasCalorieLog,
    });
  }

  const daysLogged = dailySeries.filter((d) => d.hasLog).length;
  const avgDailyCalories = daysLogged > 0 ? Math.round(totalMonthlyCalories / daysLogged) : 0;
  const avgDailyProteinG = daysLogged > 0 ? Math.round(totalProteinG / daysLogged) : 0;
  const avgDailyCarbsG = daysLogged > 0 ? Math.round(totalCarbsG / daysLogged) : 0;
  const avgDailyFatsG = daysLogged > 0 ? Math.round(totalFatsG / daysLogged) : 0;

  const macroCalSum = avgDailyProteinG * 4 + avgDailyCarbsG * 4 + avgDailyFatsG * 9;
  const macroSharePct =
    macroCalSum > 0
      ? {
          protein: Math.round(((avgDailyProteinG * 4) / macroCalSum) * 100),
          carbs: Math.round(((avgDailyCarbsG * 4) / macroCalSum) * 100),
          fats: Math.max(
            0,
            100 -
              Math.round(((avgDailyProteinG * 4) / macroCalSum) * 100) -
              Math.round(((avgDailyCarbsG * 4) / macroCalSum) * 100)
          ),
        }
      : { protein: 0, carbs: 0, fats: 0 };

  const slotStats: DietSlotStat[] = SLOT_ORDER.map(({ slot, label }) => {
    const acc = slotAcc.get(slot)!;
    const totalAccounted = acc.loggedDays + acc.skippedDays;
    return {
      slot,
      label,
      loggedDays: acc.loggedDays,
      skippedDays: acc.skippedDays,
      unloggedDays: Math.max(0, window.totalDays - totalAccounted),
      skipRatePct: totalAccounted > 0 ? pct(acc.skippedDays, totalAccounted) : 0,
      avgCaloriesWhenEaten:
        acc.loggedDays > 0 ? Math.round(acc.totalCalWhenEaten / acc.loggedDays) : 0,
      avgProteinWhenEaten:
        acc.loggedDays > 0 ? Math.round(acc.totalProteinWhenEaten / acc.loggedDays) : 0,
    };
  });

  const topFoods: TopFoodStat[] = Array.from(foodMap.entries())
    .map(([name, f]) => ({
      name,
      count: f.count,
      totalCalories: roundInt(f.totalCalories),
      totalProteinG: roundInt(f.totalProteinG),
      avgPortion: round1(f.portionSum / f.count),
      extraCount: f.extraCount,
    }))
    .sort((a, b) => b.count - a.count || b.totalProteinG - a.totalProteinG)
    .slice(0, 8);

  const totalFoodCalories = plannedCalories + extraCalories;

  return {
    loggedDateSet,
    nutrition: {
      daysLogged,
      savedDays,
      loggingPct: pct(daysLogged, window.totalDays),
      calorieTarget,
      proteinTargetG,
      avgDailyCalories,
      avgVarianceKcal: daysLogged > 0 ? avgDailyCalories - calorieTarget : 0,
      totalMonthlyCalories,
      withinTargetDays,
      highestCalorieDay,
      lowestCalorieDay,
      avgDailyProteinG,
      proteinTargetHitDays,
      proteinTargetHitPct: daysLogged > 0 ? pct(proteinTargetHitDays, daysLogged) : 0,
      avgDailyCarbsG,
      avgDailyFatsG,
      macroSharePct,
      weekdayAvgKcal: weekdayCount > 0 ? Math.round(weekdayCalSum / weekdayCount) : 0,
      weekdayAvgProteinG: weekdayCount > 0 ? Math.round(weekdayProteinSum / weekdayCount) : 0,
      weekendAvgKcal: weekendCount > 0 ? Math.round(weekendCalSum / weekendCount) : 0,
      weekendAvgProteinG: weekendCount > 0 ? Math.round(weekendProteinSum / weekendCount) : 0,
      dailySeries,
    },
    diet: {
      messPreference: appData.messPreference || 'nonveg',
      slotStats,
      plannedItemsCount,
      extraItemsCount,
      plannedCalories: roundInt(plannedCalories),
      extraCalories: roundInt(extraCalories),
      extraCalorieSharePct: pct(extraCalories, totalFoodCalories),
      nightCanteenCalories: roundInt(nightCanteenCalories),
      nightCanteenSharePct: pct(nightCanteenCalories, totalFoodCalories),
      specialMessItemsSelected,
      topFoods,
      skippedBreakfastExtraAvgKcal:
        skippedBreakfastExtraCals.length > 0
          ? Math.round(
              skippedBreakfastExtraCals.reduce((a, b) => a + b, 0) / skippedBreakfastExtraCals.length
            )
          : null,
      eatenBreakfastExtraAvgKcal:
        eatenBreakfastExtraCals.length > 0
          ? Math.round(
              eatenBreakfastExtraCals.reduce((a, b) => a + b, 0) / eatenBreakfastExtraCals.length
            )
          : null,
    },
  };
}

function computeTasksAnalytics(
  tasks: Task[],
  window: MonthWindow
): {
  tasksAnalytics: TasksAnalytics;
  completedCountByDate: Map<string, number>;
} {
  const monthTasks = (tasks || []).filter((t) => {
    const dueOrDate = (t.dueDate || t.date || '').slice(0, 10);
    const completedDate = t.completedAt ? t.completedAt.slice(0, 10) : '';
    return (
      isInRange(dueOrDate, window.startDate, window.endDate) ||
      isInRange(completedDate, window.startDate, window.endDate)
    );
  });

  const completedCountByDate = new Map<string, number>();
  const dowAcc = new Map<number, { total: number; completed: number }>();
  for (let d = 0; d < 7; d++) dowAcc.set(d, { total: 0, completed: 0 });

  let completedCount = 0;
  let pendingCount = 0;
  let onTimeCompletedCount = 0;
  let lateCompletedCount = 0;
  let overduePendingCount = 0;
  let timedTasksCount = 0;
  let timedCompletedCount = 0;
  let academicLinkedCount = 0;
  let academicCompletedCount = 0;
  let personalCount = 0;
  let personalCompletedCount = 0;
  const carriedOverSamples: string[] = [];

  for (const t of monthTasks) {
    const refDate = (t.dueDate || t.date || (t.completedAt ? t.completedAt.slice(0, 10) : '')).slice(0, 10);
    const dow = refDate ? getDayOfWeekFromYmd(refDate) : 1;
    const dowEntry = dowAcc.get(dow)!;
    dowEntry.total++;

    const isTimed = Boolean(t.startTime || t.reminderTime);
    if (isTimed) timedTasksCount++;
    if (t.linkedBlockId) academicLinkedCount++;
    else personalCount++;

    if (t.completed) {
      completedCount++;
      dowEntry.completed++;
      if (isTimed) timedCompletedCount++;
      if (t.linkedBlockId) academicCompletedCount++;
      else personalCompletedCount++;

      const doneDate = (t.completedAt ? t.completedAt.slice(0, 10) : refDate) || window.startDate;
      if (isInRange(doneDate, window.startDate, window.endDate)) {
        completedCountByDate.set(doneDate, (completedCountByDate.get(doneDate) || 0) + 1);
      }

      if (t.dueDate && t.completedAt) {
        const doneDay = t.completedAt.slice(0, 10);
        if (doneDay <= t.dueDate.slice(0, 10)) onTimeCompletedCount++;
        else lateCompletedCount++;
      }
    } else {
      pendingCount++;
      if (t.dueDate && t.dueDate.slice(0, 10) <= window.endDate) {
        overduePendingCount++;
      }
      if (carriedOverSamples.length < 5 && t.text) {
        carriedOverSamples.push(t.text.trim());
      }
    }
  }

  const timelinessKnown = onTimeCompletedCount + lateCompletedCount;
  const weekdayPattern: WeekdayTaskStat[] = MON_FIRST_DAYS.map(({ dayIdx, label }) => {
    const entry = dowAcc.get(dayIdx)!;
    return {
      dayLabel: label,
      total: entry.total,
      completed: entry.completed,
      ratePct: entry.total > 0 ? pct(entry.completed, entry.total) : 0,
    };
  });

  return {
    completedCountByDate,
    tasksAnalytics: {
      totalTasks: monthTasks.length,
      completedCount,
      pendingCount,
      completionRatePct: pct(completedCount, monthTasks.length),
      onTimeCompletedCount,
      lateCompletedCount,
      onTimeRatePct: timelinessKnown > 0 ? pct(onTimeCompletedCount, timelinessKnown) : null,
      overduePendingCount,
      timedTasksCount,
      timedCompletionRatePct:
        timedTasksCount > 0 ? pct(timedCompletedCount, timedTasksCount) : null,
      academicLinkedCount,
      academicCompletedCount,
      personalCount,
      personalCompletedCount,
      weekdayPattern,
      carriedOverSamples,
    },
  };
}

function computeLaundryAnalytics(
  batches: LaundryBatch[],
  window: MonthWindow
): {
  laundry: LaundryAnalytics;
  laundryDateSet: Set<string>;
} {
  const monthBatches = (batches || []).filter((b) => {
    const sub = (b.submitDate || b.createdAt || '').slice(0, 10);
    const ret = (b.returnDate || '').slice(0, 10);
    return (
      isInRange(sub, window.startDate, window.endDate) ||
      isInRange(ret, window.startDate, window.endDate)
    );
  });

  const laundryDateSet = new Set<string>();
  const garmentMap = new Map<string, number>();
  const turnarounds: number[] = [];

  let receivedBatches = 0;
  let pendingBatches = 0;
  let totalClothes = 0;

  for (const b of monthBatches) {
    const subKey = (b.submitDate || b.createdAt || '').slice(0, 10);
    if (isInRange(subKey, window.startDate, window.endDate)) laundryDateSet.add(subKey);

    const clothesCount = Math.max(
      0,
      Number(b.totalClothes) ||
        (b.items || []).reduce((sum, it) => sum + Math.max(0, Number(it.count) || 0), 0)
    );
    totalClothes += clothesCount;

    if (b.status === 'received') {
      receivedBatches++;
      if (b.submitDate && b.returnDate) {
        const subDay = parseYmdToUtcDayNumber(b.submitDate);
        const retDay = parseYmdToUtcDayNumber(b.returnDate);
        if (subDay !== null && retDay !== null && retDay >= subDay && retDay - subDay <= 30) {
          turnarounds.push(retDay - subDay);
        }
      }
    } else {
      pendingBatches++;
    }

    for (const item of b.items || []) {
      const cat = (item?.category || 'Other').trim();
      const cnt = Math.max(0, Number(item?.count) || 0);
      if (cnt > 0) {
        garmentMap.set(cat, (garmentMap.get(cat) || 0) + cnt);
      }
    }
  }

  const totalGarments = Array.from(garmentMap.values()).reduce((a, b) => a + b, 0) || totalClothes;
  const garmentBreakdown: GarmentStat[] = Array.from(garmentMap.entries())
    .map(([category, count]) => ({
      category,
      count,
      sharePct: pct(count, totalGarments),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    laundryDateSet,
    laundry: {
      totalBatches: monthBatches.length,
      receivedBatches,
      pendingBatches,
      totalClothes,
      avgClothesPerBatch:
        monthBatches.length > 0 ? round1(totalClothes / monthBatches.length) : 0,
      avgTurnaroundDays:
        turnarounds.length > 0
          ? round1(turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length)
          : null,
      fastestTurnaroundDays: turnarounds.length > 0 ? Math.min(...turnarounds) : null,
      slowestTurnaroundDays: turnarounds.length > 0 ? Math.max(...turnarounds) : null,
      garmentBreakdown,
    },
  };
}

function computeWeightTrajectory(appData: AppData, window: MonthWindow): WeightTrajectory {
  const history = (appData.profile?.weightHistory || [])
    .filter((w) => w?.date && typeof w.weight === 'number' && w.weight > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthEntries = history.filter((w) => isInRange(w.date, window.startDate, window.endDate));
  const goalWeightKg =
    typeof appData.profile?.goalWeight === 'number' && appData.profile.goalWeight > 0
      ? round1(appData.profile.goalWeight)
      : null;

  if (monthEntries.length === 0) {
    const latest = history.length > 0 ? round1(history[history.length - 1].weight) : null;
    return {
      startWeightKg: latest,
      endWeightKg: latest,
      deltaKg: null,
      goalWeightKg,
      remainingToGoalKg:
        latest !== null && goalWeightKg !== null ? round1(latest - goalWeightKg) : null,
      entriesCount: 0,
    };
  }

  const startWeightKg = round1(monthEntries[0].weight);
  const endWeightKg = round1(monthEntries[monthEntries.length - 1].weight);
  return {
    startWeightKg,
    endWeightKg,
    deltaKg: round1(endWeightKg - startWeightKg),
    goalWeightKg,
    remainingToGoalKg:
      goalWeightKg !== null ? round1(endWeightKg - goalWeightKg) : null,
    entriesCount: monthEntries.length,
  };
}

export function computeMonthlyAnalytics(
  recipientInput: {
    uid: string;
    email: string;
    displayName: string;
    timezone: string;
  },
  appData: AppData,
  window: MonthWindow,
  generatedAt: Date = new Date()
): MonthlyAnalyticsSummary {
  const cleanName = sanitizeFilenameSegment(recipientInput.displayName || 'LifeOS User');
  const recipient: ReportRecipient = {
    uid: recipientInput.uid,
    email: recipientInput.email,
    displayName: cleanName,
    safeFilenameBase: cleanName,
    attachmentFilename: buildPdfAttachmentFilename(cleanName, window.monthName),
    timezone: recipientInput.timezone || 'Asia/Kolkata',
  };

  const gym = computeGymAnalytics(appData.workoutLogs || [], appData.workoutPlans || [], window);
  const { nutrition, diet, loggedDateSet } = computeNutritionAndDiet(
    appData.nutritionLogs || [],
    appData,
    window
  );
  const { tasksAnalytics, completedCountByDate } = computeTasksAnalytics(
    appData.tasks || [],
    window
  );
  const { laundry, laundryDateSet } = computeLaundryAnalytics(
    appData.laundryBatches || [],
    window
  );
  const weight = computeWeightTrajectory(appData, window);

  const gymDateSet = new Set(
    (appData.workoutLogs || [])
      .filter((w) => isInRange(w?.date, window.startDate, window.endDate))
      .map((w) => w.date.slice(0, 10))
  );

  const dailyActivity: DailyActivityPoint[] = window.allDates.map((date, idx) => {
    const hasGym = gymDateSet.has(date);
    const hasNutrition = loggedDateSet.has(date);
    const tasksCompleted = completedCountByDate.get(date) || 0;
    const hasLaundry = laundryDateSet.has(date);

    let activeDomains = 0;
    if (hasGym) activeDomains++;
    if (hasNutrition) activeDomains++;
    if (tasksCompleted > 0) activeDomains++;
    if (hasLaundry) activeDomains++;

    const intensity = Math.min(4, activeDomains) as 0 | 1 | 2 | 3 | 4;

    return {
      date,
      dayOfMonth: idx + 1,
      dayOfWeek: getDayOfWeekFromYmd(date),
      hasGym,
      hasNutrition,
      tasksCompleted,
      hasLaundry,
      intensity,
    };
  });

  const overallActiveDays = dailyActivity.filter((d) => d.intensity > 0).length;

  const baseSummary: Omit<MonthlyAnalyticsSummary, 'recommendations'> = {
    recipient,
    window,
    generatedAtIso: generatedAt.toISOString(),
    overallActiveDays,
    overallActivePct: pct(overallActiveDays, window.totalDays),
    dailyActivity,
    weight,
    gym,
    nutrition,
    diet,
    tasks: tasksAnalytics,
    laundry,
  };

  const recommendations = generateMonthlyRecommendations(baseSummary);

  return {
    ...baseSummary,
    recommendations,
  };
}
