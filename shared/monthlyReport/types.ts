import type { MealSlot, MessType } from '../../src/types.ts';

export interface MonthWindow {
  monthKey: string;       // e.g. '2026-11'
  monthName: string;      // e.g. 'November'
  shortMonthName: string; // e.g. 'Nov'
  year: number;           // e.g. 2026
  nextMonthName: string;  // e.g. 'December'
  nextMonthYear: number;
  startDate: string;      // '2026-11-01'
  endDate: string;        // '2026-11-30'
  totalDays: number;
  prevMonthKey: string;
  prevStartDate: string;
  prevEndDate: string;
  allDates: string[];     // ['2026-11-01', ..., '2026-11-30']
}

export interface ReportRecipient {
  uid: string;
  email: string;
  displayName: string;
  safeFilenameBase: string;
  attachmentFilename: string;
  timezone: string;
}

export interface DailyActivityPoint {
  date: string;
  dayOfMonth: number;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  hasGym: boolean;
  hasNutrition: boolean;
  tasksCompleted: number;
  hasLaundry: boolean;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface GymWeeklyVolume {
  weekLabel: string; // 'W1' .. 'W5'
  sessions: number;
  tonnageKg: number;
  completedSets: number;
}

export interface GymSplitStat {
  splitType: string;
  scheduledCount: number;
  completedCount: number;
  adherencePct: number;
  tonnageKg: number;
}

export interface GymExerciseProgress {
  name: string;
  sessionsCount: number;
  completedSets: number;
  bestWeightKg: number;
  bestReps: number;
  est1RmKg: number;
  gain1RmKg: number;
  totalVolumeKg: number;
}

export interface GymAnalytics {
  sessionsCompleted: number;
  expectedSessions: number;
  adherencePct: number;
  avgDurationMinutes: number | null;
  totalCompletedSets: number;
  totalReps: number;
  totalTonnageKg: number;
  prevMonthSessions: number;
  prevMonthTonnageKg: number;
  tonnageDeltaPct: number | null;
  weeklyBreakdown: GymWeeklyVolume[];
  splitBreakdown: GymSplitStat[];
  topExercises: GymExerciseProgress[];
}

export interface DailyCaloriePoint {
  date: string;
  dayOfMonth: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  target: number;
  hasLog: boolean;
}

export interface NutritionAnalytics {
  daysLogged: number;
  savedDays: number;
  loggingPct: number;
  calorieTarget: number;
  proteinTargetG: number;
  avgDailyCalories: number;
  avgVarianceKcal: number;
  totalMonthlyCalories: number;
  withinTargetDays: number;
  highestCalorieDay: { date: string; calories: number } | null;
  lowestCalorieDay: { date: string; calories: number } | null;
  avgDailyProteinG: number;
  proteinTargetHitDays: number;
  proteinTargetHitPct: number;
  avgDailyCarbsG: number;
  avgDailyFatsG: number;
  macroSharePct: {
    protein: number;
    carbs: number;
    fats: number;
  };
  weekdayAvgKcal: number;
  weekdayAvgProteinG: number;
  weekendAvgKcal: number;
  weekendAvgProteinG: number;
  dailySeries: DailyCaloriePoint[];
}

export interface DietSlotStat {
  slot: MealSlot;
  label: string;
  loggedDays: number;
  skippedDays: number;
  unloggedDays: number;
  skipRatePct: number;
  avgCaloriesWhenEaten: number;
  avgProteinWhenEaten: number;
}

export interface TopFoodStat {
  name: string;
  count: number;
  totalCalories: number;
  totalProteinG: number;
  avgPortion: number;
  extraCount: number;
}

export interface DietAnalytics {
  messPreference: MessType;
  slotStats: DietSlotStat[];
  plannedItemsCount: number;
  extraItemsCount: number;
  plannedCalories: number;
  extraCalories: number;
  extraCalorieSharePct: number;
  nightCanteenCalories: number;
  nightCanteenSharePct: number;
  specialMessItemsSelected: number;
  topFoods: TopFoodStat[];
  skippedBreakfastExtraAvgKcal: number | null;
  eatenBreakfastExtraAvgKcal: number | null;
}

export interface WeekdayTaskStat {
  dayLabel: string; // 'Mon' .. 'Sun'
  total: number;
  completed: number;
  ratePct: number;
}

export interface TasksAnalytics {
  totalTasks: number;
  completedCount: number;
  pendingCount: number;
  completionRatePct: number;
  onTimeCompletedCount: number;
  lateCompletedCount: number;
  onTimeRatePct: number | null;
  overduePendingCount: number;
  timedTasksCount: number;
  timedCompletionRatePct: number | null;
  academicLinkedCount: number;
  academicCompletedCount: number;
  personalCount: number;
  personalCompletedCount: number;
  weekdayPattern: WeekdayTaskStat[];
  carriedOverSamples: string[];
}

export interface GarmentStat {
  category: string;
  count: number;
  sharePct: number;
}

export interface LaundryAnalytics {
  totalBatches: number;
  receivedBatches: number;
  pendingBatches: number;
  totalClothes: number;
  avgClothesPerBatch: number;
  avgTurnaroundDays: number | null;
  fastestTurnaroundDays: number | null;
  slowestTurnaroundDays: number | null;
  garmentBreakdown: GarmentStat[];
}

export interface WeightTrajectory {
  startWeightKg: number | null;
  endWeightKg: number | null;
  deltaKg: number | null;
  goalWeightKg: number | null;
  remainingToGoalKg: number | null;
  entriesCount: number;
}

export interface RecommendationItem {
  category: 'GYM' | 'NUTRITION' | 'DIET' | 'TO-DO' | 'LAUNDRY' | 'CROSS-DOMAIN';
  title: string;
  observation: string;
  actionStep: string;
}

export interface NextMonthTarget {
  domain: string;
  metric: string;
  lastMonthActual: string;
  nextMonthTarget: string;
}

export interface DomainCoaching {
  gym: RecommendationItem;
  nutrition: RecommendationItem;
  execution: RecommendationItem;
}

export interface OperatingPlaybook {
  morningAnchor: string;
  trainingCadence: string;
  eveningReset: string;
}

export interface MonthlyRecommendations {
  executiveSummary: string;
  strengths: RecommendationItem[];
  thinkAgain: RecommendationItem[];
  nextMonthTargets: NextMonthTarget[];
  domainCoaching: DomainCoaching;
  operatingPlaybook: OperatingPlaybook;
}

export interface MonthlyAnalyticsSummary {
  recipient: ReportRecipient;
  window: MonthWindow;
  generatedAtIso: string;
  overallActiveDays: number;
  overallActivePct: number;
  dailyActivity: DailyActivityPoint[];
  weight: WeightTrajectory;
  gym: GymAnalytics;
  nutrition: NutritionAnalytics;
  diet: DietAnalytics;
  tasks: TasksAnalytics;
  laundry: LaundryAnalytics;
  recommendations: MonthlyRecommendations;
}

