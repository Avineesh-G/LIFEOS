import type {
  MonthlyAnalyticsSummary,
  MonthlyRecommendations,
  NextMonthTarget,
  RecommendationItem,
} from './types.ts';

export function generateMonthlyRecommendations(
  summary: Omit<MonthlyAnalyticsSummary, 'recommendations'>
): MonthlyRecommendations {
  const { window, gym, nutrition, diet, tasks, laundry, overallActiveDays, overallActivePct } = summary;
  const nextMonth = window.nextMonthName;
  const strengths: RecommendationItem[] = [];
  const thinkAgain: RecommendationItem[] = [];

  // ── 1. Identify Concrete Strengths ────────────────────────────────────────
  if (gym.sessionsCompleted > 0 && gym.adherencePct >= 75) {
    strengths.push({
      category: 'GYM',
      title: `Split Adherence (${gym.adherencePct}%)`,
      observation: `${gym.sessionsCompleted} of ${gym.expectedSessions} sessions completed (${gym.totalTonnageKg.toLocaleString()} kg across ${gym.totalCompletedSets} sets).`,
      actionStep: `Maintain schedule in ${nextMonth} with gradual progressive overload on primary lifts.`,
    });
  } else if (gym.topExercises.some((ex) => ex.gain1RmKg > 0)) {
    const topGain = [...gym.topExercises].sort((a, b) => b.gain1RmKg - a.gain1RmKg)[0];
    strengths.push({
      category: 'GYM',
      title: `1RM Gain: ${topGain.name}`,
      observation: `Estimated 1RM increased by +${topGain.gain1RmKg} kg over ${topGain.sessionsCount} sessions (best: ${topGain.bestWeightKg} kg x ${topGain.bestReps}).`,
      actionStep: `Apply the same steady progression cadence to secondary lifts in ${nextMonth}.`,
    });
  }

  if (nutrition.daysLogged > 0 && nutrition.loggingPct >= 70) {
    strengths.push({
      category: 'NUTRITION',
      title: `Consistent Intake Logging (${nutrition.loggingPct}%)`,
      observation: `Logged ${nutrition.daysLogged} of ${window.totalDays} days (${nutrition.withinTargetDays} within 10% of ${nutrition.calorieTarget} kcal target).`,
      actionStep: `Keep post-meal logging active in ${nextMonth} to preserve caloric clarity.`,
    });
  } else if (nutrition.proteinTargetHitPct >= 60 && nutrition.daysLogged > 0) {
    strengths.push({
      category: 'NUTRITION',
      title: `Protein Floor Met (${nutrition.avgDailyProteinG}g/day)`,
      observation: `Reached >= ${nutrition.proteinTargetG}g protein on ${nutrition.proteinTargetHitDays} of ${nutrition.daysLogged} logged days.`,
      actionStep: `Repeat high-protein mess selections on busy weekdays in ${nextMonth}.`,
    });
  }

  if (tasks.totalTasks > 0 && tasks.completionRatePct >= 70) {
    strengths.push({
      category: 'TO-DO',
      title: `Task Execution (${tasks.completionRatePct}%)`,
      observation: `Closed ${tasks.completedCount} of ${tasks.totalTasks} scheduled tasks across ${window.monthName}.`,
      actionStep: `Continue scoping key deadlines into daily action items early each week.`,
    });
  }

  const mostConsistentSlot = [...diet.slotStats]
    .filter((s) => s.loggedDays > 0)
    .sort((a, b) => b.loggedDays - a.loggedDays)[0];
  if (mostConsistentSlot && mostConsistentSlot.loggedDays >= Math.round(window.totalDays * 0.5)) {
    strengths.push({
      category: 'DIET',
      title: `${mostConsistentSlot.label} Routine Anchored`,
      observation: `Logged ${mostConsistentSlot.loggedDays} days (avg ${mostConsistentSlot.avgCaloriesWhenEaten} kcal, ${mostConsistentSlot.avgProteinWhenEaten}g protein).`,
      actionStep: `Use this dependable anchor meal to stabilize daily energy on hectic days.`,
    });
  }

  if (laundry.totalBatches > 0 && laundry.pendingBatches === 0) {
    strengths.push({
      category: 'LAUNDRY',
      title: `Laundry Cycle Closed (${laundry.totalBatches} Batches)`,
      observation: `All ${laundry.totalClothes} submitted garments were collected cleanly within ${window.monthName}.`,
      actionStep: `Keep closing batches promptly after pickup in ${nextMonth}.`,
    });
  }

  if (strengths.length === 0) {
    strengths.push({
      category: 'CROSS-DOMAIN',
      title: `Monthly Baseline Recorded (${overallActiveDays} Days)`,
      observation: `Activity logged across ${overallActiveDays} of ${window.totalDays} days (${overallActivePct}%).`,
      actionStep: `Log one core check-in daily in ${nextMonth} to unlock deeper trend tracking.`,
    });
  }

  // ── 2. Cross-Domain "Think Again" Patterns to Improve ─────────────────────
  // Pattern A: Skipped Breakfast vs Off-Menu / Extra Calories
  const breakfastStat = diet.slotStats.find((s) => s.slot === 'breakfast');
  if (breakfastStat && breakfastStat.skippedDays >= 4) {
    const gapNote =
      diet.skippedBreakfastExtraAvgKcal !== null &&
      diet.eatenBreakfastExtraAvgKcal !== null &&
      diet.skippedBreakfastExtraAvgKcal > diet.eatenBreakfastExtraAvgKcal
        ? `Skipped-breakfast days averaged ${diet.skippedBreakfastExtraAvgKcal} kcal in extras vs ${diet.eatenBreakfastExtraAvgKcal} kcal otherwise.`
        : `Skipping early fuel drives higher late-day extras (${diet.extraCalorieSharePct}% extra share).`;
    thinkAgain.push({
      category: 'DIET',
      title: `Morning Fuel Gaps (${breakfastStat.skippedDays} Skips)`,
      observation: gapNote,
      actionStep: `Prioritize a quick protein breakfast >= 5 mornings/week in ${nextMonth}.`,
    });
  }

  // Pattern B: Gym Volume vs Low Protein Recovery Gap
  if (
    gym.sessionsCompleted >= 6 &&
    nutrition.daysLogged >= 5 &&
    nutrition.avgDailyProteinG < nutrition.proteinTargetG * 0.85
  ) {
    const gapG = Math.round(nutrition.proteinTargetG - nutrition.avgDailyProteinG);
    thinkAgain.push({
      category: 'CROSS-DOMAIN',
      title: `Protein Recovery Deficit (-${gapG}g/day)`,
      observation: `${gym.sessionsCompleted} workouts (${gym.totalTonnageKg.toLocaleString()} kg) completed, but intake averaged ${nutrition.avgDailyProteinG}g vs ${nutrition.proteinTargetG}g target.`,
      actionStep: `Add one 25–30g protein serving post-workout in ${nextMonth}.`,
    });
  }

  // Pattern C: Gym Split Imbalance (lowest vs highest split adherence)
  if (gym.splitBreakdown.length >= 2) {
    const sortedSplits = [...gym.splitBreakdown].filter((s) => s.scheduledCount >= 2);
    if (sortedSplits.length >= 2) {
      const best = sortedSplits[0];
      const weakest = [...sortedSplits].sort((a, b) => a.adherencePct - b.adherencePct)[0];
      if (best.adherencePct - weakest.adherencePct >= 25 && weakest.adherencePct < 70) {
        thinkAgain.push({
          category: 'GYM',
          title: `Split Imbalance: ${weakest.splitType} (${weakest.adherencePct}%)`,
          observation: `${best.splitType} reached ${best.adherencePct}% adherence while ${weakest.splitType} trailed at ${weakest.adherencePct}%.`,
          actionStep: `Schedule ${weakest.splitType} earlier in the week during ${nextMonth}.`,
        });
      }
    }
  } else if (gym.sessionsCompleted < 4 && gym.expectedSessions >= 8) {
    thinkAgain.push({
      category: 'GYM',
      title: `Low Session Frequency (${gym.sessionsCompleted}/${gym.expectedSessions})`,
      observation: `Training adherence finished at ${gym.adherencePct}% across ${window.monthName}.`,
      actionStep: `Anchor 3–4 fixed non-negotiable training slots per week in ${nextMonth}.`,
    });
  }

  // Pattern D: Weekday vs Weekend Calorie Drift
  if (
    nutrition.daysLogged >= 6 &&
    nutrition.weekdayAvgKcal > 0 &&
    nutrition.weekendAvgKcal > nutrition.weekdayAvgKcal + 280
  ) {
    const diff = nutrition.weekendAvgKcal - nutrition.weekdayAvgKcal;
    thinkAgain.push({
      category: 'NUTRITION',
      title: `Weekend Surplus (+${diff} kcal/day)`,
      observation: `Weekdays averaged ${nutrition.weekdayAvgKcal} kcal vs ${nutrition.weekendAvgKcal} kcal on weekends.`,
      actionStep: `Lock in a high-protein morning meal on weekends before social dining.`,
    });
  } else if (nutrition.daysLogged > 0 && nutrition.loggingPct < 55) {
    thinkAgain.push({
      category: 'NUTRITION',
      title: `Sparse Nutrition Coverage (${nutrition.loggingPct}%)`,
      observation: `Only ${nutrition.daysLogged} of ${window.totalDays} days were logged in ${window.monthName}.`,
      actionStep: `Log Lunch and Dinner immediately after eating to sharpen averages.`,
    });
  }

  // Pattern E: Tasks Backlog / Weak Day-of-Week Bottleneck
  if (tasks.totalTasks >= 5 && tasks.completionRatePct < 65) {
    const weakestDay = [...tasks.weekdayPattern]
      .filter((d) => d.total > 0)
      .sort((a, b) => a.ratePct - b.ratePct)[0];
    const dayDetail = weakestDay
      ? ` Weakest: ${weakestDay.dayLabel} (${weakestDay.ratePct}%).`
      : '';
    thinkAgain.push({
      category: 'TO-DO',
      title: `Task Carryover Backlog (${tasks.pendingCount} Open)`,
      observation: `Completion finished at ${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks}).${dayDetail}`,
      actionStep: `Cap daily queues to 3–5 priority items in ${nextMonth}.`,
    });
  } else if (tasks.totalTasks === 0) {
    thinkAgain.push({
      category: 'TO-DO',
      title: `No Tasks Tracked (${window.monthName})`,
      observation: `Zero tasks were queued or closed during the period.`,
      actionStep: `Log 2–3 key deliverables each morning in ${nextMonth}.`,
    });
  }

  // Pattern F: Laundry Open Batches
  if (laundry.pendingBatches > 0) {
    thinkAgain.push({
      category: 'LAUNDRY',
      title: `Open Laundry Batch (${laundry.pendingBatches})`,
      observation: `${laundry.pendingBatches} batch(es) remained uncollected at month-end.`,
      actionStep: `Mark pickup complete once collected to keep turnaround stats accurate.`,
    });
  }

  if (thinkAgain.length === 0) {
    thinkAgain.push({
      category: 'CROSS-DOMAIN',
      title: `Steady Weekly Footprint (${overallActivePct}%)`,
      observation: `Maintain baseline tracking during high-workload or exam weeks.`,
      actionStep: `Preserve a 10-minute evening review in ${nextMonth}.`,
    });
  }

  // ── 3. Calibrated Next-Month Targets ──────────────────────────────────────
  const nextGymGoal = Math.max(
    gym.sessionsCompleted > 0 ? Math.min(gym.expectedSessions || 24, gym.sessionsCompleted + 2) : 12,
    4
  );
  const nextProteinFloor =
    nutrition.avgDailyProteinG > 0
      ? Math.min(nutrition.proteinTargetG, Math.max(nutrition.avgDailyProteinG + 10, Math.round(nutrition.proteinTargetG * 0.85)))
      : nutrition.proteinTargetG;
  const nextTaskPctGoal =
    tasks.totalTasks > 0 ? Math.min(95, Math.max(70, tasks.completionRatePct + 10)) : 80;
  const nextLoggingDays = Math.min(
    window.totalDays,
    Math.max(20, nutrition.daysLogged + 4)
  );

  const nextMonthTargets: NextMonthTarget[] = [
    {
      domain: 'Gym Training',
      metric: 'Completed Sessions',
      lastMonthActual: `${gym.sessionsCompleted} sessions (${gym.adherencePct}%)`,
      nextMonthTarget: `${nextGymGoal} sessions`,
    },
    {
      domain: 'Nutrition',
      metric: 'Daily Protein Average',
      lastMonthActual: `${nutrition.avgDailyProteinG}g / ${nutrition.proteinTargetG}g target`,
      nextMonthTarget: `>= ${nextProteinFloor}g / day`,
    },
    {
      domain: 'Diet Discipline',
      metric: 'Logged Days Coverage',
      lastMonthActual: `${nutrition.daysLogged} / ${window.totalDays} days`,
      nextMonthTarget: `${nextLoggingDays}+ tracked days`,
    },
    {
      domain: 'To-Do Execution',
      metric: 'Monthly Completion Rate',
      lastMonthActual: `${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks})`,
      nextMonthTarget: `>= ${nextTaskPctGoal}% closure`,
    },
  ];

  const executiveSummary = `${window.monthName} ${window.year} summary: active across ${overallActiveDays} of ${window.totalDays} days (${overallActivePct}%), completing ${gym.sessionsCompleted} workouts (${gym.totalTonnageKg.toLocaleString()} kg), ${nutrition.avgDailyCalories} kcal & ${nutrition.avgDailyProteinG}g protein/day (${nutrition.daysLogged}d logged), and ${tasks.completedCount}/${tasks.totalTasks} tasks closed (${tasks.completionRatePct}%).`;

  return {
    executiveSummary,
    strengths: strengths.slice(0, 2),
    thinkAgain: thinkAgain.slice(0, 2),
    nextMonthTargets,
  };
}
