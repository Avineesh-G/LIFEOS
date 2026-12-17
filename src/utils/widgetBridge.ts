import { registerPlugin, Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import type { AppData, MealMenu, MealSlot, StudySession } from '../types';
import { formatMoney, getCurrencySymbol, resolveCurrency, resolveMonthlyBudget } from './currency.ts';
import { getCachedMonthlyMessMenu } from './messMenuCache.ts';
import { MEAL_SCHEDULE, resolveMenuForDate } from './mealSchedule.ts';
import { prepareMessSlotItems } from './foodCatalogResolver.ts';
import { formatFocusHoursMinutes, getProjectMetrics } from './projectHelpers.ts';
import { computeWeeklyReviewSummary } from './weeklyReviewEngine.ts';
import { getModuleTint } from '../ui/tokens/colors.ts';

export interface WidgetSnapshotData {
  streak: number;
  streakHistory: string;
  dayLabelsCsv: string;
  tasksDone: number;
  tasksTotal: number;
  nextTaskTitle: string;
  secondTaskTitle: string;
  studyMinutes: number;
  focusGoalMinutes: number;
  nextScheduleTime: string;
  nextScheduleTitle: string;
  nextScheduleMeta: string;
  spentToday: string;
  spentTodayNum: number;
  dailyBudgetTarget: number;
  dailyBudgetRemaining: string;
  currencySymbol: string;
  pinnedExamLabel: string;
  weeklyStatusLabel: string;
  messPreference: string;
  messTodaySlotsJson: string;
  nutritionFuelJson: string;
  laundryStateJson: string;
  interfaceColors?: string;
}

export interface WidgetUpdaterPluginType {
  requestRefresh(): Promise<void>;
  updateSnapshot(options: WidgetSnapshotData): Promise<void>;
}

export const WidgetUpdater = registerPlugin<WidgetUpdaterPluginType>('WidgetUpdater');

// ── In-memory memoized / running values ──
let cachedStreak = 0;
let lastStudySessionsRef: StudySession[] | null = null;
let cachedStudyMinutesToday = 0;
let lastStudySessionsForMinutesRef: StudySession[] | null = null;
let lastDateStr = '';

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Calculates current active streak based on consecutive study session days.
 * Returns 0 if last session is earlier than yesterday.
 */
export function calculateWidgetStreak(studySessions: StudySession[] = []): number {
  if (!Array.isArray(studySessions) || studySessions.length === 0) return 0;

  const validDates = studySessions
    .map(s => s.date)
    .filter((d): d is string => Boolean(d && typeof d === 'string'));

  const sortedDates = [...new Set(validDates)].sort();
  if (sortedDates.length === 0) return 0;

  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(new Date(Date.now() - 86400000), 'yyyy-MM-dd');

  const lastDate = sortedDates[sortedDates.length - 1];
  // If user hasn't studied today or yesterday, streak is broken
  if (lastDate !== today && lastDate !== yesterday) {
    return 0;
  }

  let currentStreak = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    if (i === 0) {
      currentStreak = 1;
    } else {
      const prev = new Date(sortedDates[i - 1]).getTime();
      const curr = new Date(sortedDates[i]).getTime();
      const diff = Math.round((curr - prev) / 86400000);
      currentStreak = diff === 1 ? currentStreak + 1 : 1;
    }
  }
  return currentStreak;
}

const MESS_SLOT_TIMES: Record<MealSlot, string> = {
  breakfast: MEAL_SCHEDULE[0].timeLabel,
  lunch: MEAL_SCHEDULE[1].timeLabel,
  snacks: MEAL_SCHEDULE[2].timeLabel,
  dinner: MEAL_SCHEDULE[3].timeLabel,
  nightCanteen: MEAL_SCHEDULE[4].timeLabel,
};

const FALLBACK_MESS_SLOTS: Record<MealSlot, { n: string; c: number; p: number; s?: boolean }[]> = {
  breakfast: [
    { n: 'Masala Dosa & Sambar', c: 340, p: 9, s: true },
    { n: 'Boiled Eggs / Sprouts', c: 155, p: 13 },
    { n: 'Milk / Tea & Fruit', c: 130, p: 5 },
  ],
  lunch: [
    { n: 'Dal Tadka & Mix Veg', c: 270, p: 11 },
    { n: 'Chapati & Steamed Rice', c: 250, p: 7 },
    { n: 'Curd / Raita Bowl', c: 95, p: 5 },
  ],
  snacks: [
    { n: 'Pav Bhaji / Samosa', c: 250, p: 6, s: true },
    { n: 'Veg Sandwich', c: 200, p: 6 },
    { n: 'Tea / Coffee / Milk', c: 80, p: 3 },
  ],
  dinner: [
    { n: 'Paneer / Chicken Curry', c: 250, p: 18, s: true },
    { n: 'Dal Makhani & Jeera Rice', c: 340, p: 12 },
    { n: 'Chapati & Sweet', c: 220, p: 5 },
  ],
  nightCanteen: [
    { n: 'Bread Omelette / Maggi', c: 270, p: 12 },
    { n: 'Paneer / Egg Roll', c: 320, p: 14, s: true },
    { n: 'Cold Coffee / Shake', c: 220, p: 7 },
  ],
};

function isLowPriorityCondiment(name: string): boolean {
  const l = name.toLowerCase();
  return (
    l.includes('pickle') ||
    l.includes('papad') ||
    l.includes('salad') ||
    l.includes('butter / jam') ||
    l === 'chutney' ||
    l === 'coconut chutney'
  );
}

function formatShortMonthDay(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    return format(parseISO(isoDate.slice(0, 10)), 'MMM d');
  } catch {
    return isoDate.slice(0, 10);
  }
}

function buildMessSlotsJson(data: AppData, now: Date): string {
  const todayIso = format(now, 'yyyy-MM-dd');
  const monthKey = todayIso.slice(0, 7);
  const messPref = data.messPreference || 'nonveg';

  let sourceMeals: MealMenu[] | undefined = data.menuMonths
    ?.find(m => m.month === monthKey)
    ?.days?.find(d => d.date === todayIso)?.meals;

  if (!sourceMeals || sourceMeals.length === 0) {
    const cached = getCachedMonthlyMessMenu();
    if (cached && cached.length > 0) {
      sourceMeals = resolveMenuForDate(now, cached)?.meals;
    }
  }

  const slotsOrder: MealSlot[] = ['breakfast', 'lunch', 'snacks', 'dinner', 'nightCanteen'];
  const out: Record<string, { t: string; items: { n: string; c: number; p: number; s: boolean }[] }> = {};

  for (const slot of slotsOrder) {
    const found = sourceMeals?.find(m => m.slot === slot);
    if (found && Array.isArray(found.items) && found.items.length > 0) {
      const prepared = prepareMessSlotItems(found.items, messPref);
      const sorted = [...prepared].sort((a, b) => {
        const aCond = isLowPriorityCondiment(a.name) ? 1 : 0;
        const bCond = isLowPriorityCondiment(b.name) ? 1 : 0;
        if (aCond !== bCond) return aCond - bCond;
        return (b.isSpecial ? 1 : 0) - (a.isSpecial ? 1 : 0);
      });
      out[slot] = {
        t: MESS_SLOT_TIMES[slot],
        items: sorted.slice(0, 5).map(it => ({
          n: it.name,
          c: Math.round(it.estCalories || 0),
          p: Math.round(it.estProtein || Math.max(1, Math.round((it.estCalories || 100) * 0.035))),
          s: Boolean(it.isSpecial),
        })),
      };
    } else {
      out[slot] = {
        t: MESS_SLOT_TIMES[slot],
        items: FALLBACK_MESS_SLOTS[slot].map(it => ({ n: it.n, c: it.c, p: it.p, s: Boolean(it.s) })),
      };
    }
  }

  return JSON.stringify(out);
}

function buildNutritionFuelJson(data: AppData, todayIso: string): string {
  const todayLog = (data.nutritionLogs || []).find(n => n.date === todayIso);
  let kcalEaten = Math.round(todayLog?.dailyTotal || 0);
  let proteinEaten = 0;

  if (todayLog && Array.isArray(todayLog.mealsEaten)) {
    let computedKcal = 0;
    for (const meal of todayLog.mealsEaten) {
      if (meal?.isSkipped) continue;
      for (const item of meal?.items || []) {
        const portion = Number(item.portion) || 1;
        computedKcal += (Number(item.calories) || 0) * portion;
        proteinEaten += (Number(item.protein) || 0) * portion;
      }
    }
    if (kcalEaten === 0 && computedKcal > 0) {
      kcalEaten = Math.round(computedKcal);
    }
  }

  const boost = data.profile?.dailyFuelBoost?.date === todayIso ? data.profile.dailyFuelBoost : null;
  const kcalTarget = Math.max(1200, Math.round((data.profile?.currentCalorieTarget || 2200) + (boost?.extraCalories || 0)));
  const proteinTarget = Math.max(40, Math.round((data.profile?.dailyProteinTarget || 140) + (boost?.extraProtein || 0)));

  return JSON.stringify({
    kcalEaten,
    kcalTarget,
    proteinEaten: Math.round(proteinEaten),
    proteinTarget,
    boost: boost ? `+${boost.extraCalories} Gym Boost` : '',
  });
}

function buildLaundryStateJson(data: AppData, now: Date): string {
  const batches = (data.laundryBatches || [])
    .slice()
    .sort((a, b) => (b.createdAt || b.submitDate || '').localeCompare(a.createdAt || a.submitDate || ''));

  const active = batches.filter(b => b.status !== 'received');
  const activeCount = active.reduce((sum, b) => sum + (Number(b.totalClothes) || 0), 0);
  const receivedCount = batches.length - active.length;

  if (active.length === 0) {
    const latest = batches[0];
    return JSON.stringify({
      status: 'clean',
      activeCount: 0,
      activeBatches: 0,
      totalBatches: batches.length,
      receivedCount,
      submitShort: latest ? formatShortMonthDay(latest.submitDate) : '',
      returnTag: latest ? `Last returned ${formatShortMonthDay(latest.returnDate || latest.submitDate)}` : 'No bags at dhobi',
      itemsCsv: '',
    });
  }

  const current = active[0];
  const baseToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let returnTag = 'Return pending';
  let returnShort = 'Pending';
  if (current.returnDate) {
    returnShort = formatShortMonthDay(current.returnDate);
    try {
      const diff = differenceInCalendarDays(parseISO(current.returnDate.slice(0, 10)), baseToday);
      if (diff === 0) returnTag = 'Return due today';
      else if (diff === 1) returnTag = 'Due tomorrow';
      else if (diff < 0) returnTag = 'Pickup ready / overdue';
      else returnTag = `Est ${returnShort}`;
    } catch {
      returnTag = `Est ${returnShort}`;
    }
  }

  const itemsCsv = (current.items || [])
    .filter(i => (i.count || 0) > 0)
    .slice(0, 6)
    .map(i => `${i.category} ×${i.count}`)
    .join(',');

  return JSON.stringify({
    status: current.status, // 'pending' | 'submitted'
    activeCount,
    activeBatches: active.length,
    totalBatches: batches.length,
    receivedCount,
    submitShort: formatShortMonthDay(current.submitDate),
    returnShort,
    returnTag,
    itemsCsv,
    notes: (current.notes || '').trim(),
  });
}

/**
 * Computes widget snapshot values with caching to avoid re-deriving
 * the entire streak history or study minutes on unrelated state updates (e.g. task toggles).
 */
export function getWidgetSnapshot(data: AppData | null | undefined): WidgetSnapshotData {
  if (!data) {
    return {
      streak: 0,
      streakHistory: '0000000',
      dayLabelsCsv: 'M,T,W,T,F,S,S',
      tasksDone: 0,
      tasksTotal: 0,
      nextTaskTitle: 'No pending tasks',
      secondTaskTitle: '',
      studyMinutes: 0,
      focusGoalMinutes: 120,
      nextScheduleTime: 'Free',
      nextScheduleTitle: 'No classes',
      nextScheduleMeta: 'Clear schedule',
      spentToday: '₹0',
      spentTodayNum: 0,
      dailyBudgetTarget: 333,
      dailyBudgetRemaining: '₹333',
      currencySymbol: '₹',
      pinnedExamLabel: '',
      weeklyStatusLabel: 'BALANCED',
      messPreference: 'nonveg',
      messTodaySlotsJson: JSON.stringify({
        breakfast: { t: MESS_SLOT_TIMES.breakfast, items: FALLBACK_MESS_SLOTS.breakfast },
        lunch: { t: MESS_SLOT_TIMES.lunch, items: FALLBACK_MESS_SLOTS.lunch },
        snacks: { t: MESS_SLOT_TIMES.snacks, items: FALLBACK_MESS_SLOTS.snacks },
        dinner: { t: MESS_SLOT_TIMES.dinner, items: FALLBACK_MESS_SLOTS.dinner },
        nightCanteen: { t: MESS_SLOT_TIMES.nightCanteen, items: FALLBACK_MESS_SLOTS.nightCanteen },
      }),
      nutritionFuelJson: JSON.stringify({ kcalEaten: 0, kcalTarget: 2200, proteinEaten: 0, proteinTarget: 140, boost: '' }),
      laundryStateJson: JSON.stringify({ status: 'clean', activeCount: 0, activeBatches: 0, totalBatches: 0, receivedCount: 0, submitShort: '', returnTag: 'No bags at dhobi', itemsCsv: '' }),
    };
  }

  const now = new Date();
  const today = format(now, 'yyyy-MM-dd');
  const dateChanged = lastDateStr !== today;
  if (dateChanged) {
    lastDateStr = today;
  }

  // 1. Streak count + 7-day momentum history (studySessions OR completed tasks on day)
  if (data.studySessions !== lastStudySessionsRef || dateChanged) {
    cachedStreak = calculateWidgetStreak(data.studySessions);
    lastStudySessionsRef = data.studySessions;
  }

  const activeDaySet = new Set<string>();
  for (const s of data.studySessions || []) {
    if (s?.date) activeDaySet.add(s.date);
  }
  const tasks = data.tasks || [];
  for (const t of tasks) {
    if (t?.completed && (t.completedAt || t.dueDate || t.date)) {
      const doneDay = (t.completedAt || t.dueDate || t.date || '').slice(0, 10);
      if (doneDay) activeDaySet.add(doneDay);
    }
  }

  const historyBits: string[] = [];
  const dayLabels: string[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = subDays(now, offset);
    const iso = format(d, 'yyyy-MM-dd');
    historyBits.push(activeDaySet.has(iso) ? '1' : '0');
    dayLabels.push(format(d, 'EEEEE').toUpperCase());
  }

  // 2. Study minutes today (memoized on studySessions reference + current date)
  if (data.studySessions !== lastStudySessionsForMinutesRef || dateChanged) {
    cachedStudyMinutesToday = (data.studySessions || [])
      .filter(s => s.date === today)
      .reduce((sum, s) => sum + (s.duration || 0), 0);
    lastStudySessionsForMinutesRef = data.studySessions;
  }

  // 3. Tasks done today, total, and next 2 pending tasks (with time prefix if set)
  let tasksDone = 0;
  let tasksTotal = 0;
  const pendingLabels: string[] = [];
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const taskDate = t?.dueDate || t?.date;
    if (taskDate === today) {
      tasksTotal++;
      if (t.completed) {
        tasksDone++;
      } else if (pendingLabels.length < 2) {
        const timeTag = t.reminderTime || t.startTime;
        pendingLabels.push(timeTag ? `${timeTag} · ${t.text || 'Pending task'}` : (t.text || 'Pending task'));
      }
    }
  }
  for (const t of tasks) {
    if (pendingLabels.length >= 2) break;
    if (!t.completed && t.text) {
      const timeTag = t.reminderTime || t.startTime;
      const lbl = timeTag ? `${timeTag} · ${t.text}` : t.text;
      if (!pendingLabels.includes(lbl)) pendingLabels.push(lbl);
    }
  }
  const nextTaskTitle = pendingLabels[0] || (tasksTotal > 0 ? 'All tasks done!' : 'Add a focus task');
  const secondTaskTitle = pendingLabels[1] || '';

  // 4. Next scheduled timetable block
  const dayOfWeek = format(now, 'EEEE');
  const nowTimeStr = format(now, 'HH:mm');

  const todayBlocks = (data.timetable || [])
    .filter(b => b.day?.toLowerCase() === dayOfWeek.toLowerCase())
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  const nextBlockIndex = todayBlocks.findIndex(b => b.startTime > nowTimeStr);
  const nextBlock = nextBlockIndex >= 0 ? todayBlocks[nextBlockIndex] : undefined;
  let nextScheduleTime = 'Free';
  let nextScheduleTitle = 'No classes left';
  let nextScheduleMeta = 'Open study window';
  if (nextBlock) {
    nextScheduleTime = nextBlock.startTime;
    nextScheduleTitle = nextBlock.subject || nextBlock.room || 'Class';
    nextScheduleMeta = [
      nextBlock.room ? `Room ${nextBlock.room}` : `Slot ${nextBlockIndex + 1}/${todayBlocks.length}`,
      nextBlock.endTime ? `until ${nextBlock.endTime}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  } else if (todayBlocks.length > 0) {
    nextScheduleTime = 'Done';
    nextScheduleTitle = 'Classes complete';
    nextScheduleMeta = `${todayBlocks.length} blocks finished`;
  }

  // 5. Today's spending (INR/USD aware) + daily pacing cap + remaining allowance
  const todaySpentNum = Math.round(
    (data.expenses || [])
      .filter(e => e.date === today)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
  const currency = resolveCurrency(data.settings);
  const spentToday = formatMoney(todaySpentNum, currency);
  const dailyBudgetTarget = Math.max(1, Math.round(resolveMonthlyBudget(data.settings) / 30));
  const remainingNum = dailyBudgetTarget - todaySpentNum;
  const dailyBudgetRemaining = remainingNum >= 0
    ? `${formatMoney(remainingNum, currency)} left`
    : `${formatMoney(Math.abs(remainingNum), currency)} over`;
  const currencySymbol = getCurrencySymbol(currency);

  // 6. Pinned Exam / Deadline Countdown + Focus Goal
  const pinnedProjects = (data.projects || [])
    .filter(p => p.status !== 'completed' && p.isPinnedCountdown && p.targetDate)
    .map(p => ({ p, m: getProjectMetrics(p, data.studySessions || []) }))
    .filter(({ m }) => m.daysLeft !== null && m.daysLeft >= 0)
    .sort((a, b) => (a.m.daysLeft ?? 999) - (b.m.daysLeft ?? 999));

  let pinnedExamLabel = '';
  let focusGoalMinutes = 120;
  if (pinnedProjects.length > 0) {
    const { p, m } = pinnedProjects[0];
    const dayTag = m.daysLeft === 0 ? 'TODAY' : `D-${m.daysLeft}`;
    const dailyTag = m.dailySuggestedMinutes > 0 ? ` · ${formatFocusHoursMinutes(m.dailySuggestedMinutes)}/d` : '';
    pinnedExamLabel = `${dayTag} · ${p.title.toUpperCase()}${dailyTag}`;
    if (m.dailySuggestedMinutes >= 30) {
      focusGoalMinutes = m.dailySuggestedMinutes;
    }
  }

  // 7. Weekly Review strain status tag
  const weekly = computeWeeklyReviewSummary(data);
  const weeklyStatusLabel =
    weekly.burnoutLevel === 'recovery_needed'
      ? 'RECOVERY'
      : weekly.burnoutLevel === 'elevated'
        ? 'ELEVATED'
        : 'BALANCED';

  // 8. Mess Menu Slots, Daily Fuel & Laundry Cycle
  const messPreference = data.messPreference || 'nonveg';
  const messTodaySlotsJson = buildMessSlotsJson(data, now);
  const nutritionFuelJson = buildNutritionFuelJson(data, today);
  const laundryStateJson = buildLaundryStateJson(data, now);

  const customColors = data.settings?.interfaceColors || {};
  const interfaceColors = JSON.stringify({
    streak: customColors.streak || customColors.gym || getModuleTint('streak'),
    tasks: customColors.tasks || getModuleTint('tasks'),
    study: customColors.focus || customColors.study || getModuleTint('focus'),
    schedule: customColors.timetable || getModuleTint('timetable'),
    spending: customColors.spending || getModuleTint('spending'),
    nutrition: customColors.nutrition || getModuleTint('nutrition'),
    laundry: customColors.laundry || getModuleTint('laundry'),
    projects: customColors.projects || getModuleTint('projects'),
    luna: customColors.luna || getModuleTint('luna'),
  });

  return {
    streak: cachedStreak,
    streakHistory: historyBits.join(''),
    dayLabelsCsv: dayLabels.join(','),
    tasksDone,
    tasksTotal,
    nextTaskTitle,
    secondTaskTitle,
    studyMinutes: cachedStudyMinutesToday,
    focusGoalMinutes,
    nextScheduleTime,
    nextScheduleTitle,
    nextScheduleMeta,
    spentToday,
    spentTodayNum: todaySpentNum,
    dailyBudgetTarget,
    dailyBudgetRemaining,
    currencySymbol,
    pinnedExamLabel,
    weeklyStatusLabel,
    messPreference,
    messTodaySlotsJson,
    nutritionFuelJson,
    laundryStateJson,
    interfaceColors,
  };
}

/**
 * Writes current widget snapshot to native widget storage.
 * Prioritizes the fast, single-call native updateSnapshot plugin method.
 * Runs non-blocking and never throws.
 */
export async function syncWidgetData(data: AppData | null | undefined): Promise<void> {
  if (!data) return;

  try {
    const snapshot = getWidgetSnapshot(data);

    // 1. Native Android path: single fast IPC call, resolved instantly on native side
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      try {
        await WidgetUpdater.updateSnapshot(snapshot);
        return;
      } catch (nativeErr) {
        console.warn('[WidgetBridge] Native updateSnapshot error, falling back to Preferences:', nativeErr);
      }
    }

    // 2. Fallback path (or non-Android platforms)
    await Promise.all([
      Preferences.set({ key: 'widget_streak_count', value: String(snapshot.streak) }),
      Preferences.set({ key: 'widget_streak_history', value: snapshot.streakHistory }),
      Preferences.set({ key: 'widget_day_labels_csv', value: snapshot.dayLabelsCsv }),
      Preferences.set({ key: 'widget_tasks_done', value: String(snapshot.tasksDone) }),
      Preferences.set({ key: 'widget_tasks_total', value: String(snapshot.tasksTotal) }),
      Preferences.set({ key: 'widget_next_task_title', value: snapshot.nextTaskTitle }),
      Preferences.set({ key: 'widget_second_task_title', value: snapshot.secondTaskTitle }),
      Preferences.set({ key: 'widget_study_minutes_today', value: String(snapshot.studyMinutes) }),
      Preferences.set({ key: 'widget_focus_goal_minutes', value: String(snapshot.focusGoalMinutes) }),
      Preferences.set({ key: 'widget_next_schedule_time', value: snapshot.nextScheduleTime }),
      Preferences.set({ key: 'widget_next_schedule_title', value: snapshot.nextScheduleTitle }),
      Preferences.set({ key: 'widget_next_schedule_meta', value: snapshot.nextScheduleMeta }),
      Preferences.set({ key: 'widget_spent_today', value: snapshot.spentToday }),
      Preferences.set({ key: 'widget_spent_today_num', value: String(snapshot.spentTodayNum) }),
      Preferences.set({ key: 'widget_daily_budget_target', value: String(snapshot.dailyBudgetTarget) }),
      Preferences.set({ key: 'widget_daily_budget_remaining', value: snapshot.dailyBudgetRemaining }),
      Preferences.set({ key: 'widget_currency_symbol', value: snapshot.currencySymbol }),
      Preferences.set({ key: 'widget_pinned_exam_label', value: snapshot.pinnedExamLabel }),
      Preferences.set({ key: 'widget_weekly_status_label', value: snapshot.weeklyStatusLabel }),
      Preferences.set({ key: 'widget_mess_preference', value: snapshot.messPreference }),
      Preferences.set({ key: 'widget_mess_today_slots_json', value: snapshot.messTodaySlotsJson }),
      Preferences.set({ key: 'widget_nutrition_fuel_json', value: snapshot.nutritionFuelJson }),
      Preferences.set({ key: 'widget_laundry_state_json', value: snapshot.laundryStateJson }),
      Preferences.set({ key: 'widget_interface_colors', value: snapshot.interfaceColors || '' }),
      Preferences.set({ key: 'widget_last_updated', value: new Date().toISOString() }),
    ]);

    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      WidgetUpdater.requestRefresh().catch(() => {});
    }
  } catch (err) {
    console.warn('[WidgetBridge] Failed to sync widget data:', err);
  }
}

/**
 * Defers and debounces widget updates so they NEVER collide with UI render frames,
 * completion animations, or haptic vibrations.
 */
export function scheduleWidgetSync(data: AppData | null | undefined, delayMs: number = 150): void {
  if (!data) return;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    // Fire-and-forget: execute asynchronously after UI paint has settled
    syncWidgetData(data).catch(() => {});
  }, delayMs);
}
