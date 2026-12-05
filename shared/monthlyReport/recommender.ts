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
      title: `Strong Split Adherence (${gym.adherencePct}%)`,
      observation: `You completed ${gym.sessionsCompleted} of ${gym.expectedSessions} planned workouts and lifted ${gym.totalTonnageKg.toLocaleString()} kg across ${gym.totalCompletedSets} completed sets.`,
      actionStep: `Maintain this core training schedule in ${nextMonth} and target a small progressive overload on your primary compound lifts.`,
    });
  } else if (gym.topExercises.some((ex) => ex.gain1RmKg > 0)) {
    const topGain = [...gym.topExercises].sort((a, b) => b.gain1RmKg - a.gain1RmKg)[0];
    strengths.push({
      category: 'GYM',
      title: `Strength Gain on ${topGain.name}`,
      observation: `Your estimated 1RM on ${topGain.name} rose by +${topGain.gain1RmKg} kg over ${topGain.sessionsCount} sessions (best set: ${topGain.bestWeightKg} kg x ${topGain.bestReps}).`,
      actionStep: `Carry the same structured progression model over to your secondary assistance movements in ${nextMonth}.`,
    });
  }

  if (nutrition.daysLogged > 0 && nutrition.loggingPct >= 70) {
    strengths.push({
      category: 'NUTRITION',
      title: `High Nutrition Tracking Discipline (${nutrition.loggingPct}%)`,
      observation: `You logged meals on ${nutrition.daysLogged} out of ${window.totalDays} days (${nutrition.withinTargetDays} days within 10% of your ${nutrition.calorieTarget} kcal target).`,
      actionStep: `Preserve your daily logging habit in ${nextMonth} so weekly intake averages remain clear and measurable.`,
    });
  } else if (nutrition.proteinTargetHitPct >= 60 && nutrition.daysLogged > 0) {
    strengths.push({
      category: 'NUTRITION',
      title: `Solid Protein Consistency (${nutrition.avgDailyProteinG}g/day)`,
      observation: `You reached your ${nutrition.proteinTargetG}g protein floor on ${nutrition.proteinTargetHitDays} of ${nutrition.daysLogged} logged days.`,
      actionStep: `Lock in your top protein-dense mess picks from ${window.monthName} as defaults on busy weekdays.`,
    });
  }

  if (tasks.totalTasks > 0 && tasks.completionRatePct >= 70) {
    strengths.push({
      category: 'TO-DO',
      title: `Reliable Task Closure (${tasks.completionRatePct}%)`,
      observation: `You completed ${tasks.completedCount} of ${tasks.totalTasks} tasks scheduled during ${window.monthName}.`,
      actionStep: `Keep breaking multi-step deadlines into concrete daily actions early in the week.`,
    });
  }

  const mostConsistentSlot = [...diet.slotStats]
    .filter((s) => s.loggedDays > 0)
    .sort((a, b) => b.loggedDays - a.loggedDays)[0];
  if (mostConsistentSlot && mostConsistentSlot.loggedDays >= Math.round(window.totalDays * 0.5)) {
    strengths.push({
      category: 'DIET',
      title: `${mostConsistentSlot.label} Routine Anchored`,
      observation: `${mostConsistentSlot.label} was your most dependable meal slot (${mostConsistentSlot.loggedDays} logged days, avg ${mostConsistentSlot.avgCaloriesWhenEaten} kcal and ${mostConsistentSlot.avgProteinWhenEaten}g protein).`,
      actionStep: `Use this dependable anchor meal to keep total daily energy steady on erratic schedule days.`,
    });
  }

  if (laundry.totalBatches > 0 && laundry.pendingBatches === 0) {
    strengths.push({
      category: 'LAUNDRY',
      title: `Zero Uncollected Laundry Backlog`,
      observation: `All ${laundry.totalBatches} laundry batches (${laundry.totalClothes} garments) submitted in ${window.monthName} were collected on cycle.`,
      actionStep: `Continue closing every batch cleanly so fresh clothes stay ready before gym and class days.`,
    });
  }

  if (strengths.length === 0) {
    strengths.push({
      category: 'CROSS-DOMAIN',
      title: `Baseline Data Captured (${overallActiveDays} Active Days)`,
      observation: `You recorded activity on ${overallActiveDays} days (${overallActivePct}%) in ${window.monthName}, establishing an honest personal baseline.`,
      actionStep: `Focus ${nextMonth} on logging at least one core anchor each day (either a meal check-in or workout) to sharpen trend visibility.`,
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
        ? `On skipped-breakfast days, off-menu extra intake averaged ${diet.skippedBreakfastExtraAvgKcal} kcal vs ${diet.eatenBreakfastExtraAvgKcal} kcal when breakfast was eaten.`
        : `Skipping early fuel shifts hunger toward evening snacks and late canteen runs.`;
    thinkAgain.push({
      category: 'DIET',
      title: `Reconsider Skipping Breakfast (${breakfastStat.skippedDays} Days Skipped)`,
      observation: `${gapNote} Unplanned late-day calories (${diet.extraCalorieSharePct}% extra share overall) make macro control harder.`,
      actionStep: `Commit to a 5-minute high-protein breakfast on at least 5 mornings per week in ${nextMonth}.`,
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
      title: `Training Volume vs Protein Deficit (-${gapG}g/day)`,
      observation: `You completed ${gym.sessionsCompleted} workouts totaling ${gym.totalTonnageKg.toLocaleString()} kg, yet average protein intake was ${nutrition.avgDailyProteinG}g against a ${nutrition.proteinTargetG}g target.`,
      actionStep: `Add one deliberate 25–30g protein serving after training or during afternoon snacks to support recovery in ${nextMonth}.`,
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
          title: `Split Imbalance: ${weakest.splitType} Trail Behind ${best.splitType}`,
          observation: `${best.splitType} reached ${best.adherencePct}% adherence (${best.completedCount}/${best.scheduledCount}), whereas ${weakest.splitType} hit only ${weakest.adherencePct}% (${weakest.completedCount}/${weakest.scheduledCount}).`,
          actionStep: `Avoid skipping ${weakest.splitType} in Week 1 of ${nextMonth}; move your toughest session earlier in the day if evening fatigue causes skips.`,
        });
      }
    }
  } else if (gym.sessionsCompleted < 4 && gym.expectedSessions >= 8) {
    thinkAgain.push({
      category: 'GYM',
      title: `Low Gym Attendance (${gym.sessionsCompleted} of ${gym.expectedSessions} Sessions)`,
      observation: `Scheduled split adherence stood at ${gym.adherencePct}% for ${window.monthName}. Long multi-day gaps stall hypertrophy adaptations.`,
      actionStep: `Lower session friction in ${nextMonth} by committing to a realistic 3–4 fixed weekly slots rather than aiming for daily sessions.`,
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
      title: `Weekend Calorie Drift (+${diff} kcal/day)`,
      observation: `Weekdays averaged ${nutrition.weekdayAvgKcal} kcal while weekends climbed to ${nutrition.weekendAvgKcal} kcal, offsetting weekday calorie discipline.`,
      actionStep: `Keep Saturday/Sunday protein intake high early in the day before social meals or outings in ${nextMonth}.`,
    });
  } else if (nutrition.daysLogged > 0 && nutrition.loggingPct < 55) {
    thinkAgain.push({
      category: 'NUTRITION',
      title: `Incomplete Meal Tracking (${nutrition.loggingPct}% Days Logged)`,
      observation: `Nutrition was recorded on ${nutrition.daysLogged} of ${window.totalDays} days. Missing days hide true caloric averages.`,
      actionStep: `Enable quick-log habits right after Lunch and Dinner so logging takes under 20 seconds a day.`,
    });
  }

  // Pattern E: Tasks Backlog / Weak Day-of-Week Bottleneck
  if (tasks.totalTasks >= 5 && tasks.completionRatePct < 65) {
    const weakestDay = [...tasks.weekdayPattern]
      .filter((d) => d.total > 0)
      .sort((a, b) => a.ratePct - b.ratePct)[0];
    const dayDetail = weakestDay
      ? ` ${weakestDay.dayLabel} had the lowest closure rate (${weakestDay.ratePct}%, ${weakestDay.completed}/${weakestDay.total}).`
      : '';
    thinkAgain.push({
      category: 'TO-DO',
      title: `Unfinished Task Carryover (${tasks.pendingCount} Pending)`,
      observation: `Overall completion was ${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks}).${dayDetail}`,
      actionStep: `Review and prune stale items immediately on Day 1 of ${nextMonth}, and cap daily priority queues to 3–5 concrete items.`,
    });
  } else if (tasks.totalTasks === 0) {
    thinkAgain.push({
      category: 'TO-DO',
      title: `No Structured Tasks Queued in ${window.monthName}`,
      observation: `Zero tasks were tracked in the To-Do queue during ${window.monthName}, leaving daily execution unmeasured.`,
      actionStep: `Add 2–3 focused daily tasks each morning in ${nextMonth} to build reliable completion visibility.`,
    });
  }

  // Pattern F: Laundry Open Batches
  if (laundry.pendingBatches > 0) {
    thinkAgain.push({
      category: 'LAUNDRY',
      title: `Open Laundry Batch Still Uncollected (${laundry.pendingBatches})`,
      observation: `${laundry.pendingBatches} laundry batch(es) remained marked uncollected at the end of ${window.monthName}.`,
      actionStep: `Verify pickup status immediately and close collected batches to keep garment counts accurate.`,
    });
  }

  if (thinkAgain.length === 0) {
    thinkAgain.push({
      category: 'CROSS-DOMAIN',
      title: `Guard Consistency Across Busy Weeks`,
      observation: `Across ${window.totalDays} days, your average active-day footprint was ${overallActivePct}%. Slight dips typically happen during mid-month exams or travel.`,
      actionStep: `Set a minimum non-negotiable baseline (10-minute log review before sleep) on hectic days in ${nextMonth}.`,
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

  const executiveSummary = `During ${window.monthName} ${window.year}, you stayed active across ${overallActiveDays} of ${window.totalDays} calendar days (${overallActivePct}%). You recorded ${gym.sessionsCompleted} gym workouts (${gym.totalTonnageKg.toLocaleString()} kg volume), averaged ${nutrition.avgDailyCalories} kcal and ${nutrition.avgDailyProteinG}g protein over ${nutrition.daysLogged} logged nutrition days, closed ${tasks.completedCount} of ${tasks.totalTasks} tasks (${tasks.completionRatePct}%), and managed ${laundry.totalBatches} laundry batch(es).`;

  return {
    executiveSummary,
    strengths: strengths.slice(0, 4),
    thinkAgain: thinkAgain.slice(0, 5),
    nextMonthTargets,
  };
}
