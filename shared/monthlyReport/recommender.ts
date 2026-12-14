import type {
  MonthlyAnalyticsSummary,
  MonthlyRecommendations,
  NextMonthTarget,
  OperatingPlaybook,
  RecommendationItem,
} from './types.ts';

export function generateMonthlyRecommendations(
  summary: Omit<MonthlyAnalyticsSummary, 'recommendations'>
): MonthlyRecommendations {
  const { window, gym, nutrition, diet, tasks, laundry, overallActiveDays, overallActivePct } = summary;
  const nextMonth = window.nextMonthName;
  const strengths: RecommendationItem[] = [];
  const thinkAgain: RecommendationItem[] = [];

  // ── 1. Identify Concrete Strengths (up to 3) ────────────────────────────────
  if (overallActivePct >= 70) {
    strengths.push({
      category: 'CROSS-DOMAIN',
      title: `Strong Daily Presence (${overallActiveDays}/${window.totalDays} Days)`,
      observation: `Recorded active LifeOS check-ins on ${overallActivePct}% of ${window.monthName}, establishing a dependable tracking habit.`,
      actionStep: `Maintain daily check-ins in ${nextMonth} and convert presence into balanced workout and task logs.`,
    });
  }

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
      actionStep: `Keep post-meal logging active in ${nextMonth} while sharpening macro distribution.`,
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
      observation: `All ${laundry.totalClothes} submitted garments were collected cleanly${laundry.avgTurnaroundDays !== null ? ` (${laundry.avgTurnaroundDays}d avg turnaround)` : ''} within ${window.monthName}.`,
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

  // ── 2. Cross-Domain "Think Again" Patterns to Improve (up to 4) ─────────────
  // Pattern A: Zero / Low Gym Sessions or Split Imbalance
  let gymCoachItem: RecommendationItem;
  if (gym.sessionsCompleted === 0) {
    gymCoachItem = {
      category: 'GYM',
      title: `Restart Training Cadence (0 Workouts)`,
      observation: `Zero completed gym sessions were recorded in ${window.monthName}${gym.expectedSessions > 0 ? ` against ${gym.expectedSessions} scheduled splits` : ''}.`,
      actionStep: `Lock 3 fixed non-negotiable starter sessions per week in ${nextMonth} and check off sets live.`,
    };
    thinkAgain.push(gymCoachItem);
  } else if (gym.splitBreakdown.length >= 2) {
    const sortedSplits = [...gym.splitBreakdown].filter((s) => s.scheduledCount >= 2);
    const best = sortedSplits[0];
    const weakest = [...sortedSplits].sort((a, b) => a.adherencePct - b.adherencePct)[0];
    if (sortedSplits.length >= 2 && best && weakest && best.adherencePct - weakest.adherencePct >= 25 && weakest.adherencePct < 70) {
      gymCoachItem = {
        category: 'GYM',
        title: `Split Imbalance: ${weakest.splitType} (${weakest.adherencePct}%)`,
        observation: `${best.splitType} reached ${best.adherencePct}% adherence while ${weakest.splitType} trailed at ${weakest.adherencePct}%.`,
        actionStep: `Schedule ${weakest.splitType} earlier in the week during ${nextMonth} so fatigue does not skip it.`,
      };
      thinkAgain.push(gymCoachItem);
    } else if (gym.adherencePct < 60) {
      gymCoachItem = {
        category: 'GYM',
        title: `Low Split Completion (${gym.sessionsCompleted}/${gym.expectedSessions || gym.sessionsCompleted})`,
        observation: `Overall split adherence finished at ${gym.adherencePct}% (${gym.totalTonnageKg.toLocaleString()} kg lifted).`,
        actionStep: `Trim excess weekly split days or protect a fixed evening workout slot in ${nextMonth}.`,
      };
      thinkAgain.push(gymCoachItem);
    } else {
      const topLift = gym.topExercises[0];
      gymCoachItem = {
        category: 'GYM',
        title: topLift ? `Build on ${topLift.name} Momentum` : `Solid Training Consistency (${gym.adherencePct}%)`,
        observation: `${gym.sessionsCompleted} sessions (${gym.totalTonnageKg.toLocaleString()} kg tonnage across ${gym.totalCompletedSets} completed sets).`,
        actionStep: `Target +2.5 kg or +1 rep on primary compound sets while preserving recovery sleep in ${nextMonth}.`,
      };
    }
  } else if (gym.sessionsCompleted < 4) {
    gymCoachItem = {
      category: 'GYM',
      title: `Low Session Frequency (${gym.sessionsCompleted} Logged)`,
      observation: `Training adherence finished at ${gym.adherencePct}% across ${window.monthName}.`,
      actionStep: `Anchor 3–4 fixed weekly training blocks in ${nextMonth} and track working sets.`,
    };
    thinkAgain.push(gymCoachItem);
  } else {
    gymCoachItem = {
      category: 'GYM',
      title: `Maintain Training Cadence (${gym.sessionsCompleted} Sessions)`,
      observation: `${gym.totalTonnageKg.toLocaleString()} kg lifted across ${gym.totalCompletedSets} sets in ${window.monthName}.`,
      actionStep: `Continue progressive overload across all planned splits in ${nextMonth}.`,
    };
  }

  // Pattern B: Protein Deficit / Calorie Drift / Skipped Breakfast
  const breakfastStat = diet.slotStats.find((s) => s.slot === 'breakfast');
  let nutritionCoachItem: RecommendationItem;
  if (
    nutrition.daysLogged >= 5 &&
    nutrition.avgDailyProteinG < nutrition.proteinTargetG * 0.75
  ) {
    const gapG = Math.round(nutrition.proteinTargetG - nutrition.avgDailyProteinG);
    nutritionCoachItem = {
      category: 'NUTRITION',
      title: `Protein Intake Gap (-${gapG}g/day)`,
      observation: `Logged intake averaged ${nutrition.avgDailyCalories.toLocaleString()} kcal with only ${nutrition.avgDailyProteinG}g protein/day vs ${nutrition.proteinTargetG}g target.`,
      actionStep: `Add 2 dedicated protein anchors (eggs/paneer/whey/chicken ~50g total) daily in ${nextMonth}.`,
    };
    thinkAgain.push(nutritionCoachItem);
  } else if (breakfastStat && breakfastStat.skippedDays >= 4) {
    const gapNote =
      diet.skippedBreakfastExtraAvgKcal !== null &&
      diet.eatenBreakfastExtraAvgKcal !== null &&
      diet.skippedBreakfastExtraAvgKcal > diet.eatenBreakfastExtraAvgKcal
        ? `Skipped-breakfast days averaged ${diet.skippedBreakfastExtraAvgKcal} kcal in extras vs ${diet.eatenBreakfastExtraAvgKcal} kcal otherwise.`
        : `Skipping early fuel drives higher late-day extras (${diet.extraCalorieSharePct}% extra share).`;
    nutritionCoachItem = {
      category: 'DIET',
      title: `Morning Fuel Gaps (${breakfastStat.skippedDays} Skips)`,
      observation: gapNote,
      actionStep: `Prioritize a quick protein breakfast >= 5 mornings/week in ${nextMonth}.`,
    };
    thinkAgain.push(nutritionCoachItem);
  } else if (
    nutrition.daysLogged >= 6 &&
    nutrition.weekdayAvgKcal > 0 &&
    nutrition.weekendAvgKcal > nutrition.weekdayAvgKcal + 280
  ) {
    const diff = nutrition.weekendAvgKcal - nutrition.weekdayAvgKcal;
    nutritionCoachItem = {
      category: 'NUTRITION',
      title: `Weekend Surplus (+${diff} kcal/day)`,
      observation: `Weekdays averaged ${nutrition.weekdayAvgKcal} kcal vs ${nutrition.weekendAvgKcal} kcal on weekends.`,
      actionStep: `Lock in a high-protein morning meal on weekends before social dining in ${nextMonth}.`,
    };
    thinkAgain.push(nutritionCoachItem);
  } else if (nutrition.daysLogged === 0 || nutrition.loggingPct < 55) {
    nutritionCoachItem = {
      category: 'NUTRITION',
      title: `Sparse Nutrition Coverage (${nutrition.loggingPct}%)`,
      observation: `${nutrition.daysLogged} of ${window.totalDays} days were logged in ${window.monthName}.`,
      actionStep: `Log Lunch and Dinner immediately after eating in ${nextMonth} to sharpen macro accuracy.`,
    };
    thinkAgain.push(nutritionCoachItem);
  } else {
    nutritionCoachItem = {
      category: 'NUTRITION',
      title: `Calorie & Macro Alignment (${nutrition.loggingPct}% Logged)`,
      observation: `Averaged ${nutrition.avgDailyCalories.toLocaleString()} kcal (${nutrition.avgDailyProteinG}g protein/day) across ${nutrition.daysLogged} days.`,
      actionStep: `Keep extra/night-canteen intake under 20% while protecting your ${nutrition.proteinTargetG}g protein floor in ${nextMonth}.`,
    };
  }

  // Secondary Diet Watchpoint (Skipped Breakfast or Weekend Surplus if not already used as nutritionCoachItem)
  if (
    breakfastStat &&
    breakfastStat.skippedDays >= 4 &&
    nutritionCoachItem.title !== `Morning Fuel Gaps (${breakfastStat.skippedDays} Skips)`
  ) {
    thinkAgain.push({
      category: 'DIET',
      title: `Morning Fuel Gaps (${breakfastStat.skippedDays} Skips)`,
      observation: `Breakfast was skipped on ${breakfastStat.skippedDays} days; extra/off-menu food represented ${diet.extraCalorieSharePct}% of logged intake.`,
      actionStep: `Keep a 10-minute breakfast routine >= 5 days/week in ${nextMonth}.`,
    });
  } else if (
    nutrition.daysLogged >= 6 &&
    nutrition.weekdayAvgKcal > 0 &&
    nutrition.weekendAvgKcal > nutrition.weekdayAvgKcal + 280 &&
    nutritionCoachItem.category !== 'NUTRITION'
  ) {
    const diff = nutrition.weekendAvgKcal - nutrition.weekdayAvgKcal;
    thinkAgain.push({
      category: 'NUTRITION',
      title: `Weekend Surplus (+${diff} kcal/day)`,
      observation: `Weekdays averaged ${nutrition.weekdayAvgKcal} kcal vs ${nutrition.weekendAvgKcal} kcal on weekends.`,
      actionStep: `Cap weekend late-night extras by pre-logging dinner in ${nextMonth}.`,
    });
  }

  // Pattern E: Tasks & Laundry Execution Coach
  let executionCoachItem: RecommendationItem;
  if (tasks.totalTasks === 0) {
    executionCoachItem = {
      category: 'TO-DO',
      title: `Activate Daily Task Capture (0 Logged)`,
      observation: `Zero tasks were created or closed during ${window.monthName}, leaving daily execution unmeasured.`,
      actionStep: `Capture 3 priority deliverables each morning in ${nextMonth} (academic + personal).`,
    };
    thinkAgain.push(executionCoachItem);
  } else if (tasks.completionRatePct < 65) {
    const weakestDay = [...tasks.weekdayPattern]
      .filter((d) => d.total > 0)
      .sort((a, b) => a.ratePct - b.ratePct)[0];
    const dayDetail = weakestDay
      ? ` Weakest: ${weakestDay.dayLabel} (${weakestDay.ratePct}%).`
      : '';
    executionCoachItem = {
      category: 'TO-DO',
      title: `Task Carryover Backlog (${tasks.pendingCount} Open)`,
      observation: `Completion finished at ${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks}).${dayDetail}`,
      actionStep: `Cap daily queues to 3–5 realistic items and review open tasks at 9 PM in ${nextMonth}.`,
    };
    thinkAgain.push(executionCoachItem);
  } else if (laundry.pendingBatches > 0) {
    executionCoachItem = {
      category: 'LAUNDRY',
      title: `Close Open Laundry Batches (${laundry.pendingBatches})`,
      observation: `${tasks.completionRatePct}% tasks closed, while ${laundry.pendingBatches} laundry batch(es) stayed open at month-end.`,
      actionStep: `Mark laundry pickups complete on collection day to keep cycle tracking exact.`,
    };
    thinkAgain.push(executionCoachItem);
  } else {
    executionCoachItem = {
      category: 'TO-DO',
      title: `Reliable Execution & Logistics (${tasks.completionRatePct}%)`,
      observation: `${tasks.completedCount}/${tasks.totalTasks} tasks closed and ${laundry.totalBatches} laundry batches processed cleanly.`,
      actionStep: `Protect time-blocked study/work slots early in the week during ${nextMonth}.`,
    };
  }

  if (thinkAgain.length === 0) {
    thinkAgain.push({
      category: 'CROSS-DOMAIN',
      title: `Maintain Balanced Momentum (${overallActivePct}%)`,
      observation: `No major negative bottlenecks surfaced across ${window.monthName}.`,
      actionStep: `Preserve a 10-minute Sunday review and protect sleep & protein targets in ${nextMonth}.`,
    });
  }

  // ── 3. Calibrated Next-Month Targets (5 Domains) ────────────────────────────
  const nextActiveDaysGoal = Math.min(window.totalDays, Math.max(22, overallActiveDays + 2));
  const nextGymGoal = Math.max(
    gym.sessionsCompleted > 0 ? Math.min(gym.expectedSessions || 24, gym.sessionsCompleted + 3) : 12,
    4
  );
  const nextProteinFloor =
    nutrition.avgDailyProteinG > 0
      ? Math.min(
          nutrition.proteinTargetG,
          Math.max(Math.round(nutrition.avgDailyProteinG + 25), Math.round(nutrition.proteinTargetG * 0.75))
        )
      : nutrition.proteinTargetG;
  const nextTaskPctGoal =
    tasks.totalTasks > 0 ? Math.min(95, Math.max(70, tasks.completionRatePct + 10)) : 80;
  const nextLoggingDays = Math.min(window.totalDays, Math.max(22, nutrition.daysLogged + 3));

  const nextMonthTargets: NextMonthTarget[] = [
    {
      domain: 'Daily Presence',
      metric: 'Active Check-In Days',
      lastMonthActual: `${overallActiveDays} / ${window.totalDays} days (${overallActivePct}%)`,
      nextMonthTarget: `${nextActiveDaysGoal}+ active days`,
    },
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
      lastMonthActual: `${nutrition.daysLogged} / ${window.totalDays} days (${nutrition.loggingPct}%)`,
      nextMonthTarget: `${nextLoggingDays}+ tracked days`,
    },
    {
      domain: 'To-Do Execution',
      metric: 'Monthly Completion Rate',
      lastMonthActual: tasks.totalTasks > 0 ? `${tasks.completionRatePct}% (${tasks.completedCount}/${tasks.totalTasks})` : '0 tasks tracked',
      nextMonthTarget: tasks.totalTasks > 0 ? `>= ${nextTaskPctGoal}% closure` : `>= 80% (3+/day)`,
    },
  ];

  // ── 4. Personalized Weekly Operating Playbook ───────────────────────────────
  const operatingPlaybook: OperatingPlaybook = {
    morningAnchor:
      breakfastStat && breakfastStat.skippedDays >= 4
        ? `Eat a 20g+ protein breakfast and queue your top 3 tasks before starting lectures or work.`
        : `Weigh in twice weekly, lock your morning meal early, and confirm today's top 3 priorities.`,
    trainingCadence:
      gym.sessionsCompleted === 0
        ? `Begin with 3 fixed 45-minute sessions per week in ${nextMonth} (Mon · Wed · Fri) and log working sets live.`
        : `Complete scheduled ${gym.splitBreakdown[0]?.splitType || 'primary'} sessions early in the week and aim for +1 rep or +2.5 kg.`,
    eveningReset:
      `Take 5 minutes before sleep to log Dinner, close pending To-Dos, and mark collected laundry batches.`,
  };

  const executiveSummary = `${window.monthName} ${window.year} summary: active across ${overallActiveDays} of ${window.totalDays} days (${overallActivePct}%), completing ${gym.sessionsCompleted} workouts (${gym.totalTonnageKg.toLocaleString()} kg lifted), averaging ${nutrition.avgDailyCalories.toLocaleString()} kcal & ${nutrition.avgDailyProteinG}g protein/day (${nutrition.daysLogged}d logged), and closing ${tasks.completedCount}/${tasks.totalTasks} tasks (${tasks.completionRatePct}%).`;

  return {
    executiveSummary,
    strengths: strengths.slice(0, 3),
    thinkAgain: thinkAgain.slice(0, 4),
    nextMonthTargets,
    domainCoaching: {
      gym: gymCoachItem,
      nutrition: nutritionCoachItem,
      execution: executionCoachItem,
    },
    operatingPlaybook,
  };
}
